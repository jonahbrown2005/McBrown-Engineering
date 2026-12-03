import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
const executablePath=process.env.CHROME_PATH||["C:/Program Files/Google/Chrome/Application/chrome.exe","C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const browser=await chromium.launch({executablePath});
try{
 const page=await browser.newPage();page.setDefaultTimeout(160000);
 await page.goto("http://127.0.0.1:"+(process.env.PORT||8765));
 await page.getByRole("button",{name:"Load Example Project"}).click();
 await page.getByRole("button",{name:"Run Optimization",exact:true}).click();
 await page.locator(".winner").waitFor();
 const section=page.locator(".supplier");
 await section.locator("article").first().waitFor();
 await section.locator("small").filter({hasText:"Recommended category match"}).first().waitFor();
 assert.ok(await section.locator("article").count() >= 5);
 for(const mode of ["Concrete"]){
 await page.getByRole("button",{name:mode,exact:true}).click();
 await section.getByText(/Ready-mix concrete/).first().waitFor();
 assert.equal(await section.locator("article").count(),10);
 assert.equal(await section.getByText("Metal supplier",{exact:true}).count(),0);
 await page.getByRole("button",{name:"Load Example Project"}).click();
 await page.getByRole("button",{name:"Run Optimization",exact:true}).click();
 await page.locator(".winner").waitFor();
 await section.locator("small").filter({hasText:"Recommended category match"}).first().waitFor();
 }
 for(const row of await section.locator("article").all()){
 assert(await row.locator('a[href^="tel:"]').count()||await row.locator('a[href^="https://"]').count());
 }
 await page.getByLabel("Project ZIP code").fill("10001");
 await section.getByRole("status").filter({hasText:"miles of 10001"}).waitFor();
 assert.ok(await section.locator("article").count()>=5);
 await page.setViewportSize({width:390,height:844});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log("Both 29631 optimization runs, contact links, category matches, mode/ZIP refresh and mobile layout passed.");
}finally{await browser.close()}


