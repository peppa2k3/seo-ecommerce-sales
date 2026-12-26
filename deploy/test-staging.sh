#!/bin/bash
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" = true && "${RUNNER_ENVIRONMENT:-}" = github-hosted ]] || exit 2
web="$1" backend="$2"
export MONGO_INITDB_ROOT_USERNAME=bootstrap
export MONGO_INITDB_ROOT_PASSWORD="$(openssl rand -hex 24)" APP_DB_PASSWORD="$(openssl rand -hex 24)" MONGO_KEY="$(openssl rand -hex 64)"
export OWNER_EMAIL=owner@example.test OWNER_PASSWORD="$(openssl rand -hex 24)"
export JWT_ACCESS_SECRET="$(openssl rand -hex 32)" JWT_REFRESH_SECRET="$(openssl rand -hex 32)"
export MONGODB_URI="mongodb://shop_app:$APP_DB_PASSWORD@mongo:27017/shop?authSource=shop&replicaSet=rs0"
export NODE_ENV=production APP_STAGING_MODE=true SITE_URL=https://ecommerce.techreview.io.vn CORS_ORIGINS=https://ecommerce.techreview.io.vn PORT=4000 UPLOAD_DIR=/data/uploads MEDIA_BASE_URL=/media
docker network create --internal staging-data >/dev/null
docker network create staging-edge >/dev/null
docker volume create staging-mongo >/dev/null
docker volume create staging-uploads >/dev/null
docker run -d --name mongo --network staging-data --memory=576m --cpus=.25 --pids-limit=128 --security-opt=no-new-privileges \
  -e MONGO_INITDB_ROOT_USERNAME -e MONGO_INITDB_ROOT_PASSWORD -e MONGO_KEY -v staging-mongo:/data/db \
  --entrypoint bash mongo@sha256:2e7d41a1f44c2298ee549ab9be485f1e09fc80864b39d55b2a738d7bd8651208 \
  -ec 'umask 077; printf "%s" "$MONGO_KEY" >/tmp/replica.key; chown mongodb:mongodb /tmp/replica.key; exec /usr/local/bin/docker-entrypoint.sh mongod --replSet rs0 --keyFile /tmp/replica.key --bind_ip_all --wiredTigerCacheSizeGB 0.25' >/dev/null
# Wait for actual final replica configuration, not temporary standalone used for root creation.
for i in $(seq 1 60); do
  if docker exec mongo mongosh --quiet --eval 'const h=db.hello(); if(h.isreplicaset!==true && h.setName!=="rs0") quit(2)' >/dev/null 2>&1; then break; fi
  sleep 2
done
mongoimg=mongo@sha256:2e7d41a1f44c2298ee549ab9be485f1e09fc80864b39d55b2a738d7bd8651208
docker run --rm --network staging-data --memory=192m --cpus=.20 -e MONGO_INITDB_ROOT_PASSWORD -e APP_DB_PASSWORD "$mongoimg" mongosh --nodb --quiet --eval '
const c=new Mongo("mongodb://bootstrap:"+process.env.MONGO_INITDB_ROOT_PASSWORD+"@mongo:27017/admin?directConnection=true");
const a=c.getDB("admin");try{const r=a.runCommand({replSetGetStatus:1});if(!r.ok) throw Error()}catch{const r=a.runCommand({replSetInitiate:{_id:"rs0",members:[{_id:0,host:"mongo:27017"}]}});if(!r.ok)quit(3);}
for(let i=0;i<60;i++){if(a.hello().isWritablePrimary)break;sleep(1000);}
if(!a.hello().isWritablePrimary)quit(4);
const s=c.getDB("shop");if(!s.getUser("shop_app"))s.createUser({user:"shop_app",pwd:process.env.APP_DB_PASSWORD,roles:[{role:"readWrite",db:"shop"}]});' >/dev/null
common=(--network staging-data --cap-drop ALL --security-opt=no-new-privileges --pids-limit=128 -e NODE_ENV -e APP_STAGING_MODE -e SITE_URL -e CORS_ORIGINS -e JWT_ACCESS_SECRET -e JWT_REFRESH_SECRET -e MONGODB_URI -e PORT -e UPLOAD_DIR -e MEDIA_BASE_URL)
docker run --rm "${common[@]}" --memory=256m --cpus=.25 -e OWNER_EMAIL -e OWNER_PASSWORD "$backend" node src/scripts/bootstrap-staging.js
docker run --rm "${common[@]}" --memory=256m --cpus=.25 -e OWNER_EMAIL -e OWNER_PASSWORD "$backend" node src/scripts/bootstrap-staging.js
docker run -d --name backend "${common[@]}" --memory=320m --cpus=.25 -v staging-uploads:/data/uploads "$backend" >/dev/null
docker run -d --name web --network staging-data --memory=320m --cpus=.15 --cap-drop ALL --security-opt=no-new-privileges --pids-limit=128 "$web" >/dev/null
docker network connect staging-edge web
for i in $(seq 1 90); do
  if docker exec web node -e 'fetch("http://localhost:3000/health").then(async r=>process.exit(r.ok&&(await r.json()).ok?0:1)).catch(()=>process.exit(1))'; then break; fi
  sleep 2
done
# Inspect through the actual frontend server, including readiness, headers, guarded POST routes and admin login.
docker exec -e OWNER_EMAIL -e OWNER_PASSWORD web node -e '
const base="http://localhost:3000", check=(x,m)=>{if(!x)throw Error(m)};
(async()=>{
 let r=await fetch(base+"/health");check(r.ok&&(await r.json()).ok,"readiness failed");
 r=await fetch(base);check(r.ok && (r.headers.get("x-robots-tag")||"").includes("noindex") && (await r.text()).includes("STAGING"),"homepage staging flag");
 r=await fetch(base+"/robots.txt");check(r.ok&&(await r.text()).includes("Disallow: /"),"robots");
 for(const path of ["/auth/register","/auth/password/forgot","/shop/checkout","/shop/quotes","/content/contact"]){
   r=await fetch(base+"/api/v1"+path,{method:"POST",headers:{"content-type":"application/json"},body:"{}"});check(r.status===403,"public write permitted: "+path);
 }
 r=await fetch(base+"/api/v1/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:process.env.OWNER_EMAIL,password:process.env.OWNER_PASSWORD})});check(r.ok,"owner login failed");const token=(await r.json()).data.accessToken;check(!!token,"missing auth");
 r=await fetch(base+"/api/v1/admin/roles",{headers:{authorization:"Bearer "+token}});check(r.ok,"admin access failed");
 r=await fetch(base+"/api/v1/admin/roles");check(r.status===401||r.status===403,"anonymous admin allowed");
 const form=new FormData();form.append("alt","isolated test pixel");form.append("file",new Blob([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC","base64")],{type:"image/png"}),"test.png");
 r=await fetch(base+"/api/v1/admin/media",{method:"POST",headers:{authorization:"Bearer "+token},body:form});check(r.ok,"staging upload failed");const media=(await r.json()).data;check(media.url.startsWith("/media/"),"invalid media URL");
 r=await fetch(base+media.url);check(r.ok&&r.headers.get("content-type")?.includes("image/webp"),"staging volume read failed");
})().catch(e=>{console.error(e.message);process.exit(1)})'
docker stop backend >/dev/null
docker exec web node -e 'fetch("http://localhost:3000/health").then(r=>process.exit(r.status===503?0:1)).catch(()=>process.exit(1))'
docker start backend >/dev/null
docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.CPUPerc}}' mongo backend web
echo 'PASS: isolated authenticated replica, owner idempotence, admin auth, no public transactions, staging noindex, health failure propagation.'
