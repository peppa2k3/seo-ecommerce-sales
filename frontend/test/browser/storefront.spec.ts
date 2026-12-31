import { test, expect } from '@playwright/test';

for (const width of [320, 390, 768, 1280]) {
  test(`menu, suggestions, buttons and footer at ${width}px`, async ({page}) => {
    await page.setViewportSize({width,height:840});
    const errors: string[]=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.goto('/');
    await expect(page.getByRole('link',{name:'PrintStore'})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    await page.locator('.category-menu > summary').click();
    await expect(page.getByRole('link',{name:'Máy in laser'})).toBeVisible();
    const panel=await page.locator('.category-panel').boundingBox();
    expect(panel!.x).toBeGreaterThanOrEqual(0);
    expect(panel!.x+panel!.width).toBeLessThanOrEqual(width+1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.category-panel')).toBeHidden();
    await page.locator('.nav-child > summary').click();
    await expect(page.getByRole('link',{name:'Danh sách hãng'})).toBeVisible();
    await page.keyboard.press('Escape');
    const input=page.getByRole('textbox',{name:'Tên, mã sản phẩm hoặc model máy'});
    await input.fill('old');await page.waitForTimeout(400);await input.fill('new');
    await expect(page.getByRole('link',{name:/Gợi ý mới/})).toBeVisible();
    await page.waitForTimeout(850);
    await expect(page.getByRole('link',{name:/Gợi ý cũ/})).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('link',{name:/Gợi ý mới/})).toBeHidden();
    await input.fill('PR-101'); await page.getByRole('button',{name:'Tìm',exact:true}).click();
    await expect(page).toHaveURL(/tim-kiem/);
    await expect(page.getByRole('heading',{name:/Kết quả cho/})).toBeVisible();
    const footer=await page.locator('footer').evaluate(el=>getComputedStyle(el).backgroundColor);
    expect(footer).toBe('rgb(20, 47, 78)');
    expect(errors).toEqual([]);
  });
}
test('slow navigation displays loading and clears it',async({page})=>{
  await page.goto('/');
  await page.route('**/tin-tuc?**',async route=>{await new Promise(r=>setTimeout(r,900));await route.continue();});
  await page.getByRole('link',{name:'Tin tức',exact:true}).click();
  // The loading boundary may render before the path commits, or the top progress indicator may be visible.
  await expect(page.getByRole('status').filter({hasText:/Đang (chuyển trang|tải nội dung)/}).first()).toBeVisible();
  await expect(page.getByRole('heading',{name:'Tin tức & hướng dẫn'})).toBeVisible();
  await expect(page.locator('.navigation-progress')).toHaveCount(0);
});
test('saved quote prints repeatable A4 table with totals and no chrome; draft is labelled',async({page,context})=>{
  await context.addCookies([{name:'li',value:'1',domain:'127.0.0.1',path:'/'}]);
  await page.goto('/admin/quotes/'+ 'a'.repeat(24));
  await expect(page.getByRole('heading',{name:'BG-FIXTURE'})).toBeVisible();
  await expect(page.getByRole('button',{name:'In / Lưu PDF'})).toBeVisible();
  await expect(page.locator('.sale-document').getByText('PrintStore')).toBeVisible();
  await expect(page.locator('.sale-total')).toContainText('10.000.000');
  await page.emulateMedia({media:'print'});
  await expect(page.locator('header')).toBeHidden();
  await expect(page.locator('footer')).toBeHidden();
  await expect(page.locator('.sale-table tbody tr')).toHaveCount(40);
  await expect(page.locator('.sale-totals')).toBeVisible();
  expect(await page.locator('.sale-table thead').evaluate(el=>getComputedStyle(el).display)).toBe('table-header-group');
  await page.pdf({path:process.env.QUOTE_PDF || '/tmp/ecommerce-quote-fixture.pdf',preferCSSPageSize:true,printBackground:false});
  await page.emulateMedia({media:'screen'});
  await page.goto('/admin/quotes/'+ 'b'.repeat(24));
  await expect(page.getByText(/BẢN NHÁP/)).toBeVisible();
  await expect(page.getByRole('button',{name:'In / Lưu PDF'})).toHaveCount(0);
});
