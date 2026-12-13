import {build} from 'esbuild'
import fs from 'node:fs'
const js=(await build({entryPoints:['game.js'],loader:{'.glb':'binary'},bundle:true,minify:true,write:false})).outputFiles[0].text
const font=fs.readFileSync('node_modules/@fontsource/oswald/files/oswald-cyrillic-700-normal.woff2').toString('base64')
fs.writeFileSync('index.html',fs.readFileSync('page.html','utf8').replace('/*SHIFT_STYLE*/',fs.readFileSync('shift.css','utf8')).replace('FONTDATA',font).replace('/*GAME*/',()=>js))
