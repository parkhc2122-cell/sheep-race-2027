import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import handler from './api/room.js';
process.env.SHEEP_LOCAL='1';
const mime={html:'text/html',js:'text/javascript',css:'text/css'};
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/room'){
      req.query=Object.fromEntries(url.searchParams);
      let body='';
      for await(const chunk of req){body+=chunk;if(body.length>8192){res.writeHead(413).end();return;}}
      req.body=body?JSON.parse(body):undefined;
      res.status=status=>{res.statusCode=status;return res;};
      res.json=data=>res.writeHead(res.statusCode,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(data));
      return await handler(req,res);
    }
    const path=url.pathname==='/'?'/index.html':url.pathname;
    if(path!=='/download/sheep-race-2027.html'&&!/^\/(?:vendor\/)?[a-z.]+$/.test(path))throw Error();
    const type=mime[path.split('.').at(-1)];
    if(!type)throw Error();
    const data=await readFile(new URL('.'+path,import.meta.url));
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(data);
  }catch{res.writeHead(404).end();}
}).listen(Number(process.env.PORT)||3000,()=>console.log('http://localhost:3000'));
