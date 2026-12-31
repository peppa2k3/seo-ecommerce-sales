const http = require('node:http');
const id = 'a'.repeat(24);
const category = {_id:'c1', name:'Máy in', fullPath:'may-in', level:0, parent:null};
const product = {_id:'p1', sku:'PR-101', name:'Máy in mẫu PR-101', slug:'may-in-pr-101', price:{status:'priced',amount:2000000,canAddToCart:true},stock:'in_stock',brand:{name:'Mẫu',slug:'mau'},images:[]};
const item = {sku:'PR-101',name:'Vật tư mẫu dùng trong kiểm thử trang in',qty:2,unitPrice:125000};
const quote = {code:'BG-FIXTURE',status:'quoted',createdAt:'2026-12-01T00:00:00Z',quotedAt:'2026-12-02T00:00:00Z',revision:1,contact:{fullName:'Khách hàng mẫu',company:'Công ty kiểm thử',phone:'0000000000',email:'fixture@example.test'},items:Array.from({length:40},(_,i)=>({...item,sku:'SKU-'+i})),notes:[],statusHistory:[]};
const config={siteName:'PrintStore',hotline:'0900000000',topbarNote:'Cửa hàng mẫu',email:'fixture@example.test'};
http.createServer(async (req,res)=>{
  const url=new URL(req.url,'http://localhost');
  let data=[]; let meta;
  switch(url.pathname){
    case '/healthz': res.writeHead(200,{'content-type':'application/json'}); return res.end(JSON.stringify({ok:true}));
    case '/api/v1/content/config': data={config}; break;
    case '/api/v1/content/menu/header': data=[{label:'Tin tức',href:'/tin-tuc'},{label:'Báo giá',href:'/bao-gia'},{label:'Đối tác',href:'/thuong-hieu',children:[{label:'Danh sách hãng',href:'/thuong-hieu'}]}];break;
    case '/api/v1/content/menu/footer': data=[{label:'Liên hệ',href:'/lien-he'}];break;
    case '/api/v1/catalog/categories': data=[category,{_id:'c2',name:'Máy in laser',fullPath:'may-in/laser',level:1,parent:'c1'}];break;
    case '/api/v1/catalog/brands': data=[{name:'Mẫu',slug:'mau'}];break;
    case '/api/v1/catalog/home': data={categories:[category],banners:[],newProducts:[product],featuredProducts:[],sections:[]};break;
    case '/api/v1/catalog/suggest': {
      const q=url.searchParams.get('q');
      await new Promise(r=>setTimeout(r,q==='old'?850:25));
      data={products:[{...product,name:q==='old'?'Gợi ý cũ':'Gợi ý mới'}],models:[]};break;
    }
    case '/api/v1/catalog/products': data=[product];meta={total:1};break;
    case '/api/v1/catalog/machines/search': data={products:[],models:[]};break;
    case '/api/v1/content/articles': await new Promise(r=>setTimeout(r,1100));data=[{slug:'fixture',title:'Tin mẫu'}];break;
    case '/api/v1/shop/cart': data={lines:[]};break;
    case '/api/v1/auth/refresh': data={accessToken:'fixture'};break;
    case '/api/v1/auth/me': data={id,email:'fixture@example.test',tier:'owner',permissions:['*']};break;
    case '/api/v1/admin/quotes/'+id: data=quote;break;
    case '/api/v1/admin/quotes/'+ 'b'.repeat(24): data={...quote,status:'contacted',quotedAt:null,items:[{...item,unitPrice:undefined}]};break;
    default: data=[];
  }
  res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({success:true,data,meta}));
}).listen(4400,'127.0.0.1');
