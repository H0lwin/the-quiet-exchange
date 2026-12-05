const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,(char)=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[char]||char));

const safeUrl=(value:string)=>{
 const url=value.trim();
 return /^(https?:\/\/|\/|#)/i.test(url)?escapeHtml(url):"#";
};

const inline=(text:string)=>escapeHtml(text)
 .replace(/`([^`]+)`/g,"<code>$1</code>")
 .replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>")
 .replace(/\*([^*]+)\*/g,"<em>$1</em>")
 .replace(/\[([^\]]+)\]\(([^)]+)\)/g,(match,label,url)=>`<a href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`);

export function renderMarkdown(source:string):string{
 const lines=(source||"").replace(/\r/g,"").split("\n");
 let html="";let list:"ul"|"ol"|null=null;let code=false;let codeLines:string[]=[];
 const closeList=()=>{if(list){html+=`</${list}>`;list=null}};
 for(const line of lines){
  if(line.startsWith("```")){closeList();if(code){html+=`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`;codeLines=[];code=false}else code=true;continue}
  if(code){codeLines.push(line);continue}
  const ul=line.match(/^[-*]\s+(.+)/);const ol=line.match(/^\d+\.\s+(.+)/);
  const item=ul||ol;if(item){const type=ul?"ul":"ol";if(list!==type){closeList();html+=`<${type}>`;list=type}html+=`<li>${inline(item[1]??"")}</li>`;continue}
  closeList();
  if(/^#\s/.test(line))html+=`<h2>${inline(line.slice(2))}</h2>`;
  else if(/^##\s/.test(line))html+=`<h3>${inline(line.slice(3))}</h3>`;
  else if(/^>\s/.test(line))html+=`<blockquote>${inline(line.slice(2))}</blockquote>`;
  else if(line.trim())html+=`<p>${inline(line)}</p>`;
 }
 closeList();if(code)html+=`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`;
 return html;
}

export function wrapSelection(text:string,start:number,end:number,before:string,after=before,placeholder="text"):{value:string;start:number;end:number}{
 const selected=text.slice(start,end)||placeholder;
 const value=text.slice(0,start)+before+selected+after+text.slice(end);
 return {value,start:start+before.length,end:start+before.length+selected.length};
}
