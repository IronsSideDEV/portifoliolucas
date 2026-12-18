import {renderToString} from "react-dom/server";import {readFileSync,writeFileSync} from "node:fs";import App from "../src/App";
const url=(process.env.VITE_SITE_URL||"").replace(/\/$/,"");
writeFileSync("dist/index.html",readFileSync("dist/index.html","utf8").replace('<div id="root"></div>',()=>`<div id="root">${renderToString(<App/>)}</div>`));
writeFileSync("dist/sitemap.xml",`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${url}/</loc></url></urlset>`);
writeFileSync("dist/robots.txt",`User-agent: *\nAllow: /\nSitemap: ${url}/sitemap.xml\n`);
