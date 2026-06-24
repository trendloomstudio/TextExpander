function applyTheme(theme){
  const root=document.documentElement;
  const btn=document.getElementById('theme-toggle');
  if(theme==='dark'){root.setAttribute('data-theme','dark');btn?.classList.add('show-sun')}
  else if(theme==='light'){root.setAttribute('data-theme','light');btn?.classList.remove('show-sun')}
  else{root.removeAttribute('data-theme');btn?.classList.toggle('show-sun',window.matchMedia('(prefers-color-scheme: dark)').matches)}
}
function normalizeSnippets(data){
  if(Array.isArray(data))return data;
  if(!data||typeof data!=='object')return[];
  return Object.entries(data).map(([shortcut,expansion])=>({
    id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),shortcut,
    expansion:typeof expansion==='object'?expansion.expansion:expansion,
    category:typeof expansion==='object'?expansion.category||'':'',
    enabled:typeof expansion==='object'?expansion.enabled!==false:true,
    usageCount:typeof expansion==='object'?expansion.usageCount||0:0,
    domainRules:typeof expansion==='object'?expansion.domainRules||'':'',
    createdAt:typeof expansion==='object'?expansion.createdAt||Date.now():Date.now(),
    lastUsedAt:typeof expansion==='object'?expansion.lastUsedAt||0:0,
    pinned:typeof expansion==='object'?!!expansion.pinned:false,
    priority:typeof expansion==='object'?expansion.priority||0:0,
    oneTime:typeof expansion==='object'?!!expansion.oneTime:false,
    conditions:typeof expansion==='object'?expansion.conditions||'':'',
    htmlMode:typeof expansion==='object'?!!expansion.htmlMode:false,
    tags:typeof expansion==='object'&&Array.isArray(expansion.tags)?expansion.tags:[],
    notes:typeof expansion==='object'?expansion.notes||'':'',
    cycle:typeof expansion==='object'&&Array.isArray(expansion.cycle)?expansion.cycle:null,
    encrypted:typeof expansion==='object'?!!expansion.encrypted:false
  }))
}
function fuzzyScore(query,text){
  if(!query)return 1;
  const q=query.toLowerCase(),t=text.toLowerCase();
  if(t===q)return 2;
  if(t.startsWith(q))return 1.5;
  if(t.includes(q))return 1;
  let qi=0;
  for(let ti=0;ti<t.length&&qi<q.length;ti++){if(t[ti]===q[qi])qi++}
  return qi===q.length?.5:0
}
const PRESETS=[
  {name:'Email & Communication',snippets:[
    {shortcut:';sig',expansion:'Best regards,\nJane Doe\nProduct Specialist'},
    {shortcut:';brb',expansion:'I will be right back in a few minutes!'},
    {shortcut:';ty',expansion:'Thank you for your help!'},
    {shortcut:';omw',expansion:'On my way!'}
  ]},
  {name:'Code Snippets',snippets:[
    {shortcut:';cl',expansion:'console.log();'},
    {shortcut:';fn',expansion:'function name() {\n  \n}'},
    {shortcut:';if',expansion:'if (condition) {\n  \n}'}
  ]},
  {name:'Address & Contact',snippets:[
    {shortcut:';addr',expansion:'123 Main Street, Suite 100\nNew York, NY 10001'},
    {shortcut:';phone',expansion:'+1 (555) 123-4567'},
    {shortcut:';email',expansion:'jane.doe@company.com'}
  ]},
  {name:'Social Media',snippets:[
    {shortcut:';tw',expansion:'Check out this article: {{clipboard}}'},
    {shortcut:';li',expansion:'I am excited to share that {{selection}}'},
    {shortcut:';tag',expansion:'#productivity #tips #{{random:dev,design,writing}}'}
  ]},
  {name:'Customer Support',snippets:[
    {shortcut:';welcome',expansion:'Welcome! How can I help you today?'},
    {shortcut:';thanks',expansion:'Thank you for your patience! Let me look into that.'},
    {shortcut:';resolve',expansion:'Glad we could resolve this. Let us know if you need anything else!'}
  ]},
  {name:'Developer Comments',snippets:[
    {shortcut:';todo',expansion:'// TODO: {{cursor}}'},
    {shortcut:';fixme',expansion:'// FIXME: {{cursor}}'},
    {shortcut:';note',expansion:'// NOTE: {{cursor}}'}
  ]},
  {name:'UUID & Identifiers',snippets:[
    {shortcut:';uuid',expansion:'{{uuid}}'},
    {shortcut:';hash',expansion:'{{hash:{{selection}}}}'},
    {shortcut:';b64',expansion:'{{base64:{{selection}}}}'}
  ]}
]
const i18n={en:{title:'Text Expander',add:'Add Snippet',update:'Update Snippet',edit:'Edit',
delete:'Delete',enable:'Enable',disable:'Disable',export:'Export',import:'Import',
presets:'Presets',search:'Search...',shortcut:'Shortcut',expansion:'Expansion',
category:'Category',domain:'Domain',settings:'Settings',stats:'Stats',
profiles:'Profiles',all:'All',noSnippets:'No snippets saved yet.',
noMatch:'No snippets match your search.',deleted:'Snippet deleted',undo:'Undo',
selected:'selected',duplicate:'Duplicate',pinned:'Pinned',sortBy:'Sort by',
usage:'Usage',name:'Name',date:'Date',lastUsed:'Last used',never:'Never',now:'just now',
notes:'Notes',tags:'Tags',htmlMode:'HTML Mode',cycle:'Cycle',play:'Test',
compact:'Compact',encrypt:'Encrypt',env:'Env Vars',wizard:'Wizard',
prefix:'Prefix',autoCorrect:'Auto-correct',oneTime:'One-time',condition:'Condition',
preview:'Preview',insert:'Insert var'}}
let lang='en'

document.addEventListener('DOMContentLoaded',()=>{
  const shortcutInput=document.getElementById('shortcut')
  const expansionInput=document.getElementById('expansion')
  const categoryInput=document.getElementById('snippet-category')
  const domainInput=document.getElementById('snippet-domain')
  const tagsInput=document.getElementById('snippet-tags')
  const notesInput=document.getElementById('snippet-notes')
  const htmlModeToggle=document.getElementById('snippet-html')
  const addBtn=document.getElementById('add-btn')
  const snippetList=document.getElementById('snippet-list')
  const searchInput=document.getElementById('search')
  const themeToggle=document.getElementById('theme-toggle')
  const toast=document.getElementById('toast')
  const toastMsg=document.getElementById('toast-message')
  const toastAction=document.getElementById('toast-action')
  const categoryFilters=document.getElementById('category-filters')
  const bulkBar=document.getElementById('bulk-bar')
  const bulkCount=document.getElementById('bulk-count')
  const bulkDeleteBtn=document.getElementById('bulk-delete')
  const bulkDisableBtn=document.getElementById('bulk-disable')
  const bulkEnableBtn=document.getElementById('bulk-enable')
  const bulkExportBtn=document.getElementById('bulk-export')
  const bulkEncryptBtn=document.getElementById('bulk-encrypt')
  const bulkCategoryBtn=document.getElementById('bulk-category')
  const previewContent=document.getElementById('preview-content')
  const sortSelect=document.getElementById('sort-select')
  const prefixInput=document.getElementById('prefix-input')
  const autocorrectToggle=document.getElementById('autocorrect-toggle')
  const autocorrectEditor=document.getElementById('autocorrect-editor')
  const varInsertBtns=document.querySelectorAll('.var-btn')
  const paletteOverlay=document.getElementById('palette-overlay')
  const paletteInput=document.getElementById('palette-input')
  const paletteResults=document.getElementById('palette-results')
  const paletteToggle=document.getElementById('palette-toggle')
  const editorOverlay=document.getElementById('editor-overlay')
  const modalTitle=document.getElementById('modal-title')
  const editorClose=document.getElementById('editor-close')
  const editorCancel=document.getElementById('editor-cancel')
  const presetsPanel=document.getElementById('presets-panel')
  const presetsClose=document.getElementById('presets-close')
  const wizardPanel=document.getElementById('wizard-panel')
  const wizardClose=document.getElementById('wizard-close')
  const importFile=document.getElementById('import-file')

  let snippets=[],editingId=null,activeCategory='',selectedIds=new Set(),sortMode='usage',lastClickedIdx=-1

  chrome.storage.sync.get('theme',r=>applyTheme(r.theme||'auto'))
  themeToggle?.addEventListener('click',()=>{
    const cur=document.documentElement.getAttribute('data-theme')
    let next
    if(!cur)next=window.matchMedia('(prefers-color-scheme: dark)').matches?'light':'dark'
    else if(cur==='dark')next='light'
    else next='dark'
    applyTheme(next)
    chrome.storage.sync.set({theme:next})
  })
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{
    if(!document.documentElement.getAttribute('data-theme'))applyTheme('auto')
  })

  function loadSnippets(){
    chrome.storage.sync.get(['snippets'],r=>{snippets=normalizeSnippets(r.snippets);render();checkStorage()})
  }
  loadSnippets()
  function saveSnippets(cb){chrome.storage.sync.set({snippets},()=>{render();if(cb)cb();checkStorage()})}
  function loadSettings(){
    chrome.storage.sync.get(['prefix','enableAutoCorrect','autoCorrectMap','sortMode'],r=>{
      if(prefixInput)prefixInput.value=r.prefix||''
      if(autocorrectToggle)autocorrectToggle.checked=r.enableAutoCorrect!==false
      if(autocorrectEditor){
        const map=r.autoCorrectMap||null
        autocorrectEditor.value=map?Object.entries(map).map(([k,v])=>k+'='+v).join('\n'):''
      }
      if(r.sortMode)sortMode=r.sortMode
      if(sortSelect)sortSelect.value=sortMode
    })
  }
  loadSettings()
  function checkStorage(){}

  /* ── Views ── */
  function switchView(view){
    document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'))
    const el=document.getElementById('view-'+view)
    if(el)el.classList.add('active')
    document.querySelectorAll('.nav-pill').forEach(p=>p.classList.toggle('active',p.dataset.view===view))
    if(view==='snippets'){renderList(searchInput?.value?.toLowerCase()||'')}
    if(view==='stats'){renderStats()}
    if(view==='profiles'){loadProfiles()}
    if(view==='env'){loadEnvEditor()}
    closePresetsWizard()
  }
  document.querySelectorAll('.nav-pill').forEach(pill=>{
    pill.addEventListener('click',()=>{
      const view=pill.dataset.view
      if(view)switchView(view)
    })
  })

  /* ── Dashboard ── */
  function renderDashboard(){
    const total=snippets.length
    const enabled=snippets.filter(s=>s.enabled).length
    const totalUses=snippets.reduce((sum,s)=>sum+(s.usageCount||0),0)
    const categories=new Set(snippets.map(s=>s.category||'').filter(Boolean)).size
    const topSnippet=snippets.reduce((best,s)=>(s.usageCount||0)>((best?.usageCount)||0)?s:best,null)
    document.getElementById('hero-total').textContent=total
    document.getElementById('hero-active').textContent=enabled
    document.getElementById('hero-uses').textContent=totalUses
    document.getElementById('hero-categories').textContent=categories
    const topEl=document.getElementById('dash-top-snippets')
    if(topSnippet){
      topEl.innerHTML='<strong style="color:var(--text)">'+escHtml(topSnippet.shortcut)+'</strong> — '+topSnippet.usageCount+' uses'
    } else {topEl.textContent='No snippets yet.'}
    if(document.getElementById('snippet-count'))document.getElementById('snippet-count').textContent=total
  }
  document.getElementById('hero-add')?.addEventListener('click',()=>openEditor())
  document.getElementById('hero-browse')?.addEventListener('click',()=>switchView('snippets'))
  document.getElementById('hero-export')?.addEventListener('click',()=>exportSnippets())
  document.getElementById('hero-import')?.addEventListener('click',()=>importFile?.click())
  document.getElementById('dash-presets')?.addEventListener('click',()=>{presetsPanel.style.display='flex'})
  document.getElementById('dash-wizard')?.addEventListener('click',()=>{wizardPanel.style.display='flex'})
  document.getElementById('dash-palette')?.addEventListener('click',()=>openPalette())
  document.getElementById('dash-analytics')?.addEventListener('click',()=>switchView('stats'))

  /* ── Render ── */
  function render(){renderDashboard();renderCategoryFilters();renderList(searchInput?.value?.toLowerCase()||'');renderStats()}
  function renderCategoryFilters(){
    if(!categoryFilters)return
    categoryFilters.innerHTML='<span class="filter-pill active" data-cat="">'+t('all')+'</span>'
    const cats=[...new Set(snippets.map(s=>s.category||'').filter(Boolean))].sort()
    for(const c of cats){
      const pill=document.createElement('span')
      pill.className='filter-pill'+(c===activeCategory?' active':'')
      pill.textContent=c
      pill.dataset.cat=c
      pill.addEventListener('click',()=>{activeCategory=activeCategory===c?'':c;render()})
      categoryFilters.appendChild(pill)
    }
  }
  function t(key){return i18n[lang]?.[key]||key}
  function showToast(msg,actionLabel,actionFn,duration=4000){
    toastMsg.textContent=msg
    if(actionLabel&&actionFn){
      toastAction.textContent=actionLabel
      toastAction.onclick=()=>{actionFn();hideToast()}
      toastAction.style.display=''
    }else toastAction.style.display='none'
    toast.classList.add('open')
    clearTimeout(toast._timer)
    toast._timer=setTimeout(hideToast,duration)
  }
  function hideToast(){toast.classList.remove('open');clearTimeout(toast._timer)}
  function formatRelativeTime(ts){
    if(!ts)return t('never')
    const diff=Date.now()-ts,mins=Math.floor(diff/60000)
    if(mins<1)return t('now')
    if(mins<60)return mins+'m'
    const hours=Math.floor(mins/60)
    if(hours<24)return hours+'h'
    const days=Math.floor(hours/24)
    if(days<30)return days+'d'
    return new Date(ts).toLocaleDateString()
  }
  function toggleEnabled(id){const s=snippets.find(x=>x.id===id);if(s){s.enabled=!s.enabled;saveSnippets()}}
  function togglePinned(id){const s=snippets.find(x=>x.id===id);if(s){s.pinned=!s.pinned;s.priority=s.pinned?1:0;saveSnippets()}}
  function duplicateSnippet(id){
    const s=snippets.find(x=>x.id===id)
    if(!s)return
    const copy={...s,id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),shortcut:s.shortcut+'_copy',createdAt:Date.now()}
    snippets.push(copy);saveSnippets();showToast('Snippet duplicated')
  }
  function deleteSnippet(id){
    const s=snippets.find(x=>x.id===id)
    snippets=snippets.filter(x=>x.id!==id)
    const restored=s
    saveSnippets()
    showToast(t('deleted'),t('undo'),()=>{snippets.push(restored);saveSnippets()})
    if(editingId===id)closeEditor()
  }

  /* ── Editor ── */
  function openEditor(){
    editorOverlay?.classList.add('open')
    setTimeout(()=>shortcutInput?.focus(),100)
  }
  function closeEditor(){
    editorOverlay?.classList.remove('open')
    editingId=null
    shortcutInput.value='';expansionInput.value='';categoryInput.value='';domainInput.value=''
    if(tagsInput)tagsInput.value='';if(notesInput)notesInput.value=''
    if(htmlModeToggle)htmlModeToggle.checked=false
    addBtn.textContent=t('add');addBtn.classList.remove('editing')
    if(previewContent)previewContent.textContent=''
    modalTitle.textContent='New Snippet'
  }
  editorOverlay?.addEventListener('click',e=>{if(e.target===editorOverlay)closeEditor()})
  editorClose?.addEventListener('click',closeEditor)
  editorCancel?.addEventListener('click',closeEditor)
  document.getElementById('fab-add')?.addEventListener('click',()=>{closeEditor();openEditor()})
  document.querySelectorAll('.domain-preset').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const di=document.getElementById('snippet-domain')||document.getElementById('wiz-domain')
      if(di)di.value=btn.dataset.domain
    })
  })

  function startEdit(id){
    const s=snippets.find(x=>x.id===id)
    if(!s)return
    editingId=id
    shortcutInput.value=s.shortcut;expansionInput.value=s.expansion
    categoryInput.value=s.category||'';domainInput.value=s.domainRules||''
    if(tagsInput)tagsInput.value=(s.tags||[]).join(', ')
    if(notesInput)notesInput.value=s.notes||''
    if(htmlModeToggle)htmlModeToggle.checked=s.htmlMode
    addBtn.textContent=t('update');addBtn.classList.add('editing')
    modalTitle.textContent='Edit Snippet'
    updatePreview(s.expansion)
    openEditor()
  }
  addBtn.addEventListener('click',()=>{
    const shortcut=shortcutInput.value.trim(),expansion=expansionInput.value.trim()
    if(!shortcut||!expansion)return
    const tags=tagsInput?tagsInput.value.split(',').map(s=>s.trim()).filter(Boolean):[]
    const notes=notesInput?notesInput.value.trim():''
    const htmlMode=htmlModeToggle?htmlModeToggle.checked:false
    if(editingId){
      const s=snippets.find(x=>x.id===editingId)
      if(s){s.shortcut=shortcut;s.expansion=expansion;s.category=categoryInput.value.trim();s.domainRules=domainInput.value.trim();s.tags=tags;s.notes=notes;s.htmlMode=htmlMode;saveSnippets()}
      closeEditor()
    }else{
      if(snippets.some(x=>x.shortcut===shortcut)){
        if(!confirm('Shortcut "'+shortcut+'" already exists. Overwrite?'))return
        const existing=snippets.find(x=>x.shortcut===shortcut)
        existing.expansion=expansion;existing.category=categoryInput.value.trim()
        existing.domainRules=domainInput.value.trim();existing.tags=tags;existing.notes=notes;existing.htmlMode=htmlMode
        saveSnippets();closeEditor();return
      }
      snippets.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),shortcut,expansion,category:categoryInput.value.trim(),enabled:true,usageCount:0,domainRules:domainInput.value.trim(),createdAt:Date.now(),lastUsedAt:0,pinned:false,priority:0,oneTime:false,conditions:'',htmlMode,tags,notes,cycle:null,encrypted:false})
      saveSnippets(()=>{closeEditor()})
    }
  })
  expansionInput?.addEventListener('input',()=>updatePreview(expansionInput.value))
  function updatePreview(text){
    if(!previewContent)return
    const now=new Date()
    let preview=text
      .replace(/\{\{date\}\}/gi,now.toLocaleDateString())
      .replace(/\{\{time\}\}/gi,now.toLocaleTimeString())
      .replace(/\{\{datetime\}\}/gi,now.toLocaleString())
      .replace(/\{\{day\}\}/gi,now.toLocaleDateString(undefined,{weekday:'long'}))
      .replace(/\{\{date:([^}]+)\}\}/gi,(_,fmt)=>formatDate(now,fmt.trim()))
      .replace(/\{\{random:([^}]+)\}\}/gi,'[random]')
      .replace(/\{\{select:([^}]+)\}\}/gi,'[select]')
      .replace(/\{\{clipboard\}\}/gi,'[clipboard]')
      .replace(/\{\{url\}\}/gi,'[url]')
      .replace(/\{\{selection\}\}/gi,'[selection]')
      .replace(/\{\{cursor\}\}/gi,'|')
      .replace(/\{\{counter:([^}]+)\}\}/gi,'[counter]')
      .replace(/\{\{=([^}]+)\}\}/gi,'[calc]')
      .replace(/\{\{uuid\}\}/gi,uuidv4())
      .replace(/\{\{useragent\}\}/gi,navigator.userAgent.substring(0,40)+'...')
      .replace(/\{\{hash:([^}]+)\}\}/gi,'[hash]')
      .replace(/\{\{base64:([^}]+)\}\}/gi,'[base64]')
      .replace(/\{\{fetch:([^}]+)\}\}/gi,'[fetch...]')
      .replace(/\{\{if:([^}]+)\}\}/gi,'[if]')
      .replace(/\{\{expand:([^}]+)\}\}/gi,'[expand]')
    previewContent.textContent=preview||'(empty)'
  }
  function uuidv4(){
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
      const r=Math.random()*16|0
      return (c==='x'?r:(r&0x3|0x8)).toString(16)
    })
  }
  function formatDate(now,fmt){
    if(!fmt)return now.toLocaleDateString()
    const pad=n=>String(n).padStart(2,'0')
    const map={YYYY:now.getFullYear(),YY:String(now.getFullYear()).slice(-2),MM:pad(now.getMonth()+1),M:now.getMonth()+1,DD:pad(now.getDate()),D:now.getDate(),HH:pad(now.getHours()),H:now.getHours(),hh:pad(now.getHours()%12||12),h:now.getHours()%12||12,mm:pad(now.getMinutes()),ss:pad(now.getSeconds()),A:now.getHours()>=12?'PM':'AM',a:now.getHours()>=12?'pm':'am'}
    let result=fmt
    for(const[key,val]of Object.entries(map))result=result.replace(key,String(val))
    return result
  }
  varInsertBtns?.forEach(btn=>{
    btn.addEventListener('click',()=>{
      const varName=btn.dataset.var
      if(varName){
        const start=expansionInput.selectionStart,end=expansionInput.selectionEnd
        const text=expansionInput.value
        expansionInput.value=text.substring(0,start)+'{{'+varName+'}}'+text.substring(end)
        expansionInput.focus()
        expansionInput.selectionStart=expansionInput.selectionEnd=start+varName.length+4
        expansionInput.dispatchEvent(new Event('input'))
      }
    })
  })
  searchInput?.addEventListener('input',e=>renderList(e.target.value.toLowerCase()))

  /* ── Bulk ── */
  function updateBulkBar(){
    const count=selectedIds.size
    if(count>0){bulkBar?.classList.add('active');if(bulkCount)bulkCount.textContent=count+' '+t('selected')}
    else bulkBar?.classList.remove('active')
  }
  function toggleSelect(id,shiftKey){
    if(shiftKey&&lastClickedIdx>=0){
      const filtered=getFilteredSnippets()
      const currentIdx=filtered.findIndex(s=>s.id===id)
      if(currentIdx>=0&&lastClickedIdx>=0){
        const start=Math.min(lastClickedIdx,currentIdx),end=Math.max(lastClickedIdx,currentIdx)
        for(let i=start;i<=end;i++)selectedIds.add(filtered[i].id)
      }
    }else{
      if(selectedIds.has(id))selectedIds.delete(id);else selectedIds.add(id)
      lastClickedIdx=getFilteredSnippets().findIndex(s=>s.id===id)
    }
    updateBulkBar();renderList(searchInput?.value?.toLowerCase()||'')
  }
  function getFilteredSnippets(){
    let filtered=snippets.filter(s=>{
      if(activeCategory&&(s.category||'')!==activeCategory)return false
      return true
    })
    const query=searchInput?.value?.toLowerCase()||''
    if(query){
      const statusFilters=[]
      let searchText=query
      if(searchText.includes('is:disabled')){statusFilters.push('disabled');searchText=searchText.replace('is:disabled','').trim()}
      if(searchText.includes('is:enabled')){statusFilters.push('enabled');searchText=searchText.replace('is:enabled','').trim()}
      if(searchText.includes('is:pinned')){statusFilters.push('pinned');searchText=searchText.replace('is:pinned','').trim()}
      if(searchText.includes('is:one-time')){statusFilters.push('one-time');searchText=searchText.replace('is:one-time','').trim()}
      if(searchText.includes('is:encrypted')){statusFilters.push('encrypted');searchText=searchText.replace('is:encrypted','').trim()}
      const domainMatch=searchText.match(/domain:(\S+)/)
      let domainFilter=''
      if(domainMatch){domainFilter=domainMatch[1];searchText=searchText.replace(domainMatch[0],'').trim()}
      filtered=filtered.filter(s=>{
        if(statusFilters.includes('disabled')&&s.enabled)return false
        if(statusFilters.includes('enabled')&&!s.enabled)return false
        if(statusFilters.includes('pinned')&&!s.pinned)return false
        if(statusFilters.includes('one-time')&&!s.oneTime)return false
        if(statusFilters.includes('encrypted')&&!s.encrypted)return false
        if(domainFilter&&!s.domainRules.toLowerCase().includes(domainFilter.toLowerCase()))return false
        if(!searchText)return true
        return fuzzyScore(searchText,s.shortcut)>0||fuzzyScore(searchText,s.expansion)>0||fuzzyScore(searchText,s.category||'')>0||(s.tags||[]).some(t=>fuzzyScore(searchText,t)>0)
      })
    }
    return filtered
  }
  function getDragAfterElement(container,y){
    const draggable=[...container.querySelectorAll('.snippet-card:not(.dragging)')]
    return draggable.reduce((closest,child)=>{
      const box=child.getBoundingClientRect(),offset=y-box.top-box.height/2
      if(offset<0&&offset>closest.offset)return{offset,element:child}
      return closest
    },{offset:Number.NEGATIVE_INFINITY}).element
  }
  function reorderSnippets(){
    const ids=[...snippetList.querySelectorAll('.snippet-card')].map(el=>el.dataset.id)
    snippets.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id))
    saveSnippets()
  }

  /* ── Render List ── */
  function renderList(query){
    snippetList.innerHTML=''
    let filtered=getFilteredSnippets()
    const pinned=filtered.filter(s=>s.pinned),unpinned=filtered.filter(s=>!s.pinned)
    function sortFn(arr){
      if(sortMode==='name')return arr.sort((a,b)=>a.shortcut.localeCompare(b.shortcut))
      if(sortMode==='date')return arr.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))
      if(sortMode==='lastUsed')return arr.sort((a,b)=>(b.lastUsedAt||0)-(a.lastUsedAt||0))
      return arr.sort((a,b)=>(b.usageCount||0)-(a.usageCount||0))
    }
    filtered=[...sortFn(pinned),...sortFn(unpinned)]
    if(!query&&document.getElementById('snippet-count'))document.getElementById('snippet-count').textContent=snippets.length
    if(filtered.length===0){
      snippetList.innerHTML='<div class="empty-state"><svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin:0 auto 10px;opacity:0.3"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="9" y1="3" x2="9" y2="21"></line></svg>'+(query?t('noMatch'):t('noSnippets'))+'</div>'
      return
    }
    const grouped={}
    for(const s of filtered){
      const cat=s.category||'(uncategorized)'
      if(!grouped[cat])grouped[cat]=[]
      grouped[cat].push(s)
    }
    for(const[cat,items]of Object.entries(grouped)){
      const catDiv=document.createElement('div')
      catDiv.className='cat-header'
      catDiv.innerHTML='<span>'+escHtml(cat)+'</span><span class="count">'+items.length+'</span>'
      catDiv.addEventListener('dblclick',()=>{
        const newName=prompt('Rename category "'+cat+'" to:',cat)
        if(newName&&newName.trim()&&newName.trim()!==cat){
          for(const s of snippets){if((s.category||'(uncategorized)')===cat)s.category=newName.trim()}
          saveSnippets()
        }
      })
      snippetList.appendChild(catDiv)
      for(const s of items){
        const card=document.createElement('div')
        card.className='snippet-card'+(s.enabled?'':' disabled')+(selectedIds.has(s.id)?' selected':'')+(s.pinned?' pinned':'')
        card.dataset.id=s.id;card.draggable=true
        const tagsStr=(s.tags||[]).length>0?(s.tags||[]).slice(0,3).map(t=>'<span class="card-tag">'+escHtml(t)+'</span>').join(''):''
        card.innerHTML=
          '<div class="card-top">'+
            '<label class="card-check"><input type="checkbox" class="snippet-select" data-id="'+s.id+'" '+(selectedIds.has(s.id)?'checked':'')+'></label>'+
            '<span class="card-shortcut'+(s.enabled?'':' muted')+'">'+escHtml(s.shortcut)+'</span>'+
            (s.htmlMode?'<span class="card-badge html">H</span>':'')+
            (s.oneTime?'<span class="card-badge one-time">1x</span>':'')+
            (s.encrypted?'<span class="card-badge encrypted">KEY</span>':'')+
            '<div class="card-actions">'+
              '<button class="card-action-btn pin" title="Toggle pin"><svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="'+(s.pinned?'currentColor':'none')+'" stroke="currentColor" stroke-width="2"><path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2z"/></svg></button>'+
              '<button class="card-action-btn" title="Duplicate"><svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg></button>'+
              '<button class="card-action-btn" title="Enable/Disable"><svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg></button>'+
              '<button class="card-action-btn" title="Edit"><svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button>'+
              '<button class="card-action-btn danger" title="Delete"><svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button>'+
              '<span class="card-drag"><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="16" y2="6"></line><line x1="8" y1="12" x2="16" y2="12"></line><line x1="8" y1="18" x2="16" y2="18"></line></svg></span>'+
            '</div>'+
          '</div>'+
          '<div class="card-preview">'+escHtml(s.expansion.substring(0,80))+'</div>'+
          '<div class="card-meta">'+
            (s.category?'<span class="card-meta-item">'+escHtml(s.category)+'</span>':'')+
            (s.domainRules?'<span class="card-meta-item">'+escHtml(s.domainRules)+'</span>':'')+
            tagsStr+
            '<span class="card-usage-count">'+(s.usageCount||0)+'</span>'+
          '</div>'
        card.querySelector('.card-check')?.addEventListener('click',e=>e.stopPropagation())
        card.querySelectorAll('.card-action-btn')[0]?.addEventListener('click',e=>{e.stopPropagation();togglePinned(s.id)})
        card.querySelectorAll('.card-action-btn')[1]?.addEventListener('click',e=>{e.stopPropagation();duplicateSnippet(s.id)})
        card.querySelectorAll('.card-action-btn')[2]?.addEventListener('click',e=>{e.stopPropagation();toggleEnabled(s.id)})
        card.querySelectorAll('.card-action-btn')[3]?.addEventListener('click',e=>{e.stopPropagation();startEdit(s.id)})
        card.querySelectorAll('.card-action-btn')[4]?.addEventListener('click',e=>{e.stopPropagation();deleteSnippet(s.id)})
        const selectChk=card.querySelector('.snippet-select')
        if(selectChk)selectChk.addEventListener('change',e=>toggleSelect(s.id,e.shiftKey))
        card.addEventListener('dragstart',()=>card.classList.add('dragging'))
        card.addEventListener('dragend',()=>{card.classList.remove('dragging');reorderSnippets()})
        snippetList.appendChild(card)
      }
    }
    snippetList.addEventListener('dragover',e=>{
      e.preventDefault()
      const dragging=snippetList.querySelector('.dragging')
      if(!dragging)return
      const after=getDragAfterElement(snippetList,e.clientY)
      if(after)snippetList.insertBefore(dragging,after);else snippetList.appendChild(dragging)
    })
  }

  /* ── Stats ── */
  function renderStats(){
    const total=snippets.length,enabled=snippets.filter(s=>s.enabled).length
    const totalUses=snippets.reduce((sum,s)=>sum+(s.usageCount||0),0)
    const topSnippet=snippets.reduce((best,s)=>(s.usageCount||0)>((best?.usageCount)||0)?s:best,null)
    const categories=new Set(snippets.map(s=>s.category||'').filter(Boolean)).size
    const totalTags=new Set(snippets.flatMap(s=>s.tags||[])).size
    const avgPerf=(snippets.reduce((sum,s)=>sum+(s.usageCount||0),0)/Math.max(snippets.length,1)).toFixed(1)
    document.getElementById('stat-snippets').textContent=total
    document.getElementById('stat-active').textContent=enabled
    document.getElementById('stat-uses').textContent=totalUses
    document.getElementById('stat-categories').textContent=categories
    document.getElementById('stat-tags').textContent=totalTags
    document.getElementById('stat-avg').textContent=avgPerf
    if(topSnippet){
      document.getElementById('stat-top-name').textContent=escHtml(topSnippet.shortcut)
      document.getElementById('stat-top-uses').textContent=topSnippet.usageCount||0
    }
    chrome.storage.sync.getBytesInUse?chrome.storage.sync.getBytesInUse(null,b=>{
      document.getElementById('perf-storage').textContent=Math.round(b/1024)+'KB'
    }):(document.getElementById('perf-storage').textContent='--')
  }

  sortSelect?.addEventListener('change',()=>{sortMode=sortSelect.value;chrome.storage.sync.set({sortMode});renderList(searchInput?.value?.toLowerCase()||'')})
  prefixInput?.addEventListener('change',()=>chrome.storage.sync.set({prefix:prefixInput.value}))
  autocorrectToggle?.addEventListener('change',()=>chrome.storage.sync.set({enableAutoCorrect:autocorrectToggle.checked}))
  autocorrectEditor?.addEventListener('change',()=>{
    const lines=autocorrectEditor.value.split('\n').filter(Boolean),map={}
    for(const line of lines){const eqIdx=line.indexOf('=');if(eqIdx>0)map[line.substring(0,eqIdx).trim()]=line.substring(eqIdx+1).trim()}
    chrome.storage.sync.set({autoCorrectMap:map})
  })
  function escHtml(str){const d=document.createElement('div');d.textContent=str;return d.innerHTML}

  /* ── Export / Import ── */
  function exportSnippets(){
    const data=selectedIds.size>0?snippets.filter(s=>selectedIds.has(s.id)):snippets
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
    const url=URL.createObjectURL(blob)
    const a=document.createElement('a');a.href=url;a.download='text-expander-snippets.json';a.click()
    URL.revokeObjectURL(url);selectedIds.clear();updateBulkBar()
  }
  document.getElementById('export-btn')?.addEventListener('click',exportSnippets)
  document.getElementById('import-btn')?.addEventListener('click',()=>importFile?.click())
  importFile?.addEventListener('change',e=>{
    const file=e.target.files[0];if(!file)return
    const reader=new FileReader()
    reader.onload=ev=>{
      try{
        const data=JSON.parse(ev.target.result),imported=normalizeSnippets(data)
        if(imported.length===0){alert('No valid snippets found.');return}
        if(confirm('Import '+imported.length+' snippet(s)?\nOK = Merge\nCancel = Replace all')){
          for(const s of imported){if(!snippets.some(x=>x.shortcut===s.shortcut))snippets.push(s)}
        }else snippets=imported
        saveSnippets()
      }catch{alert('Invalid JSON file.')}
    }
    reader.readAsText(file);e.target.value=''
  })
  document.getElementById('csv-export-btn')?.addEventListener('click',()=>{
    const data=selectedIds.size>0?snippets.filter(s=>selectedIds.has(s.id)):snippets
    const headers='shortcut,expansion,category,domainRules,enabled,usageCount,tags,notes\n'
    const rows=data.map(s=>{
      const exp='"'+s.expansion.replace(/"/g,'""')+'"'
      const tags=(s.tags||[]).join(';')
      const notes='"'+ (s.notes||'').replace(/"/g,'""')+'"'
      return s.shortcut+','+exp+','+(s.category||'')+','+(s.domainRules||'')+','+s.enabled+','+(s.usageCount||0)+','+tags+','+notes
    }).join('\n')
    const blob=new Blob([headers+rows],{type:'text/csv'})
    const url=URL.createObjectURL(blob);const a=document.createElement('a')
    a.href=url;a.download='text-expander-snippets.csv';a.click()
    URL.revokeObjectURL(url)
  })
  document.getElementById('csv-import-btn')?.addEventListener('click',()=>{
    const input=document.createElement('input')
    input.type='file';input.accept='.csv'
    input.addEventListener('change',e=>{
      const file=e.target.files[0];if(!file)return
      const reader=new FileReader()
      reader.onload=ev=>{
        try{
          const lines=ev.target.result.split('\n').filter(Boolean)
          const imported=[]
          for(let i=1;i<lines.length;i++){
            const parts=lines[i].split(',')
            if(parts.length>=2){
              let expansion=parts.slice(1,-4).join(',')||parts[1]
              if(expansion.startsWith('"')&&expansion.endsWith('"'))expansion=expansion.slice(1,-1).replace(/""/g,'"')
              const tags=(parts[6]||'').split(';').filter(Boolean)
              let notes=parts.slice(7).join(',').trim()
              if(notes.startsWith('"')&&notes.endsWith('"'))notes=notes.slice(1,-1).replace(/""/g,'"')
              imported.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),shortcut:parts[0].trim(),expansion:expansion.trim(),category:parts[2]?.trim()||'',domainRules:parts[3]?.trim()||'',enabled:parts[4]?.trim()!=='false',usageCount:parseInt(parts[5])||0,createdAt:Date.now(),lastUsedAt:0,pinned:false,priority:0,oneTime:false,conditions:'',htmlMode:false,tags,notes,cycle:null,encrypted:false})
            }
          }
          if(imported.length===0){alert('No valid CSV rows found.');return}
          if(confirm('Import '+imported.length+' snippet(s) from CSV?')){
            for(const s of imported){if(!snippets.some(x=>x.shortcut===s.shortcut))snippets.push(s)}
            saveSnippets();showToast('Imported '+imported.length+' snippet(s)')
          }
        }catch{alert('Invalid CSV file.')}
      }
      reader.readAsText(file)
    })
    input.click()
  })
  document.getElementById('import-convert-btn')?.addEventListener('click',()=>{
    const input=document.createElement('input')
    input.type='file';input.accept='.json,.texpander,.csv,.txt'
    input.addEventListener('change',e=>{
      const file=e.target.files[0];if(!file)return
      const reader=new FileReader()
      reader.onload=ev=>{
        try{
          const text=ev.target.result;let imported=[]
          try{const json=JSON.parse(text);imported=normalizeSnippets(json)}
          catch{
            const lines=text.split('\n').filter(Boolean)
            for(const line of lines){
              const parts=line.split('\t')
              if(parts.length>=2)imported.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),shortcut:parts[0].trim(),expansion:parts.slice(1).join('\t').trim(),category:'',enabled:true,usageCount:0,domainRules:'',createdAt:Date.now(),lastUsedAt:0,pinned:false,priority:0,oneTime:false,conditions:'',htmlMode:false,tags:[],notes:'',cycle:null,encrypted:false})
            }
          }
          if(imported.length===0){alert('No valid snippets found in file.');return}
          for(const s of imported){if(!snippets.some(x=>x.shortcut===s.shortcut))snippets.push(s)}
          saveSnippets();showToast('Imported '+imported.length+' snippet(s)')
        }catch{alert('Could not parse file.')}
      }
      reader.readAsText(file)
    })
    input.click()
  })

  /* ── Presets ── */
  presetsClose?.addEventListener('click',()=>presetsPanel.style.display='none')
  document.getElementById('presets-btn')?.addEventListener('click',()=>{presetsPanel.style.display='flex';closePresetsWizard()})
  const presetsContainer=document.getElementById('presets-container')
  if(presetsContainer){
    for(const pack of PRESETS){
      const div=document.createElement('div')
      div.className='preset-pack'
      div.innerHTML='<div class="preset-head"><span>'+pack.name+'</span><button class="preset-load">Add '+pack.snippets.length+'</button></div>'
      div.querySelector('.preset-load').addEventListener('click',()=>{
        for(const p of pack.snippets){
          if(!snippets.some(x=>x.shortcut===p.shortcut))
            snippets.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),...p,category:pack.name,enabled:true,usageCount:0,domainRules:'',createdAt:Date.now(),lastUsedAt:0,pinned:false,priority:0,oneTime:false,conditions:'',htmlMode:false,tags:[],notes:'',cycle:null,encrypted:false})
        }
        saveSnippets();presetsPanel.style.display='none'
      })
      presetsContainer.appendChild(div)
    }
  }

  function closePresetsWizard(){
    presetsPanel.style.display='none';wizardPanel.style.display='none'
  }

  /* ── Wizard ── */
  wizardClose?.addEventListener('click',()=>wizardPanel.style.display='none')
  document.getElementById('wizard-btn')?.addEventListener('click',()=>{wizardPanel.style.display='flex';closePresetsWizard()})
  document.getElementById('wizard-form')?.addEventListener('submit',e=>{
    e.preventDefault()
    const wShortcut=document.getElementById('wiz-shortcut')?.value.trim()
    const wExpansion=document.getElementById('wiz-expansion')?.value.trim()
    const wCategory=document.getElementById('wiz-category')?.value.trim()
    const wDomain=document.getElementById('wiz-domain')?.value.trim()
    const wTags=document.getElementById('wiz-tags')?.value.split(',').map(s=>s.trim()).filter(Boolean)||[]
    if(!wShortcut||!wExpansion)return
    snippets.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),shortcut:wShortcut,expansion:wExpansion,category:wCategory||'',enabled:true,usageCount:0,domainRules:wDomain||'',createdAt:Date.now(),lastUsedAt:0,pinned:false,priority:0,oneTime:false,conditions:'',htmlMode:false,tags:wTags,notes:'',cycle:null,encrypted:false})
    saveSnippets();wizardPanel.style.display='none'
    document.getElementById('wiz-shortcut').value='';document.getElementById('wiz-expansion').value=''
    document.getElementById('wiz-category').value='';document.getElementById('wiz-domain').value=''
    document.getElementById('wiz-tags').value=''
    showToast('Snippet created via wizard')
  })

  /* ── Profiles ── */
  function loadProfiles(){
    const container=document.getElementById('profiles-container')
    if(!container)return
    chrome.storage.sync.get('profiles',r=>{
      const profiles=r.profiles||[]
      container.innerHTML=''
      for(const p of profiles){
        const card=document.createElement('div')
        card.className='profile-card'
        card.innerHTML='<div><div class="profile-name">'+escHtml(p.name||'Unnamed')+'</div><div class="profile-info">'+escHtml(p.email||'')+(p.phone?' · '+escHtml(p.phone):'')+'</div></div>'+
          '<div class="profile-actions">'+
            '<button class="profile-act-btn fill" data-action="fill" data-id="'+p.id+'">Fill</button>'+
            '<button class="profile-act-btn edit" data-action="edit" data-id="'+p.id+'">Edit</button>'+
            '<button class="profile-act-btn del" data-action="delete" data-id="'+p.id+'">Del</button>'+
          '</div>'
        card.querySelector('[data-action="fill"]')?.addEventListener('click',()=>fillForm(p))
        card.querySelector('[data-action="edit"]')?.addEventListener('click',()=>editProfile(p))
        card.querySelector('[data-action="delete"]')?.addEventListener('click',()=>deleteProfile(p.id))
        container.appendChild(card)
      }
      const addBtn=document.createElement('button')
      addBtn.className='btn btn-secondary'
      addBtn.textContent='+ Add Profile'
      addBtn.style.cssText='margin-top:8px;width:100%'
      addBtn.addEventListener('click',()=>editProfile(null))
      container.appendChild(addBtn)
    })
  }
  function editProfile(profile){
    const name=prompt('Profile name:',profile?.name||'')?.trim()
    if(name===undefined)return
    const email=prompt('Email:',profile?.email||'')?.trim()||''
    const phone=prompt('Phone:',profile?.phone||'')?.trim()||''
    const address=prompt('Address:',profile?.address||'')?.trim()||''
    chrome.storage.sync.get('profiles',r=>{
      const profiles=r.profiles||[]
      if(profile){const found=profiles.find(p=>p.id===profile.id);if(found){found.name=name;found.email=email;found.phone=phone;found.address=address}}
      else profiles.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),name,email,phone,address})
      chrome.storage.sync.set({profiles},()=>{loadProfiles();showToast('Profile saved')})
    })
  }
  function deleteProfile(id){
    if(!confirm('Delete this profile?'))return
    chrome.storage.sync.get('profiles',r=>{
      const profiles=(r.profiles||[]).filter(p=>p.id!==id)
      chrome.storage.sync.set({profiles},()=>{loadProfiles();showToast('Profile deleted')})
    })
  }
  function fillForm(profile){
    chrome.tabs.query({active:true,currentWindow:true},tabs=>{
      if(tabs[0]){chrome.tabs.sendMessage(tabs[0].id,{action:'fill-form',profile}).catch(()=>showToast('Cannot autofill — reload the page?'));showToast('Filling form...')}
    })
  }

  /* ── Env ── */
  function loadEnvEditor(){
    const container=document.getElementById('env-editor')
    if(!container)return
    chrome.storage.sync.get('envStore',r=>{
      const env=r.envStore||{}
      container.innerHTML=''
      const list=document.createElement('div')
      list.className='env-list'
      for(const[k,v]of Object.entries(env)){
        const row=document.createElement('div')
        row.className='env-row'
        row.innerHTML='<input class="env-key" value="'+escHtml(k)+'" placeholder="Key"><input class="env-val" value="'+escHtml(v)+'" placeholder="Value"><button class="env-del card-action-btn danger" title="Remove" style="flex-shrink:0">&times;</button>'
        row.querySelector('.env-del').addEventListener('click',()=>{row.remove();saveEnv()})
        list.appendChild(row)
      }
      container.appendChild(list)
      const addBtn=document.createElement('button')
      addBtn.className='btn btn-primary'
      addBtn.textContent='+ Add Variable'
      addBtn.style.cssText='margin-top:6px;font-size:11px;height:28px;padding:0 12px'
      addBtn.addEventListener('click',()=>{
        const row=document.createElement('div')
        row.className='env-row'
        row.innerHTML='<input class="env-key" placeholder="Key"><input class="env-val" placeholder="Value"><button class="env-del card-action-btn danger" title="Remove" style="flex-shrink:0">&times;</button>'
        row.querySelector('.env-del').addEventListener('click',()=>{row.remove();saveEnv()})
        list.appendChild(row)
      })
      container.appendChild(addBtn)
      const saveBtn=document.createElement('button')
      saveBtn.className='btn btn-primary'
      saveBtn.textContent='Save Variables'
      saveBtn.style.cssText='margin-top:8px'
      saveBtn.addEventListener('click',saveEnv)
      container.appendChild(saveBtn)
    })
  }
  function saveEnv(){
    const env={}
    document.querySelectorAll('#env-editor .env-row').forEach(row=>{
      const k=row.querySelector('.env-key')?.value.trim(),v=row.querySelector('.env-val')?.value.trim()
      if(k)env[k]=v||''
    })
    chrome.storage.sync.set({envStore:env});showToast('Environment variables saved')
  }

  /* ── Bulk actions ── */
  bulkCategoryBtn?.addEventListener('click',()=>{
    if(selectedIds.size===0)return
    const newCat=prompt('Assign category to '+selectedIds.size+' selected snippet(s):')
    if(newCat===null)return
    for(const s of snippets){if(selectedIds.has(s.id))s.category=newCat.trim()}
    selectedIds.clear();saveSnippets();updateBulkBar()
  })
  bulkEncryptBtn?.addEventListener('click',()=>{
    if(selectedIds.size===0)return
    for(const s of snippets){if(selectedIds.has(s.id))s.encrypted=!s.encrypted}
    selectedIds.clear();saveSnippets();updateBulkBar()
  })
  bulkDeleteBtn?.addEventListener('click',()=>{
    if(selectedIds.size===0)return
    if(!confirm('Delete '+selectedIds.size+' snippet(s)?'))return
    snippets=snippets.filter(s=>!selectedIds.has(s.id));selectedIds.clear();saveSnippets();updateBulkBar()
  })
  bulkDisableBtn?.addEventListener('click',()=>{
    for(const s of snippets){if(selectedIds.has(s.id))s.enabled=false}
    selectedIds.clear();saveSnippets();updateBulkBar()
  })
  bulkEnableBtn?.addEventListener('click',()=>{
    for(const s of snippets){if(selectedIds.has(s.id))s.enabled=true}
    selectedIds.clear();saveSnippets();updateBulkBar()
  })
  bulkExportBtn?.addEventListener('click',exportSnippets)

  /* ── Keyboard ── */
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(editorOverlay?.classList.contains('open')){closeEditor();return}
      if(paletteOverlay?.classList.contains('open')){closePalette();return}
      if(presetsPanel.style.display==='flex'){presetsPanel.style.display='none';return}
      if(wizardPanel.style.display==='flex'){wizardPanel.style.display='none';return}
      hideToast()
    }
    if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();openPalette()}
    if((e.ctrlKey||e.metaKey)&&e.key==='n'){e.preventDefault();closeEditor();openEditor()}
    if((e.ctrlKey||e.metaKey)&&e.key==='f'){e.preventDefault();searchInput?.focus();searchInput?.select()}
  })

  /* ── Command Palette ── */
  paletteToggle?.addEventListener('click',openPalette)
  function openPalette(){
    paletteOverlay.classList.add('open')
    paletteInput.value=''
    paletteInput.focus()
    renderPalette('')
  }
  function closePalette(){paletteOverlay.classList.remove('open')}
  paletteOverlay?.addEventListener('click',e=>{if(e.target===paletteOverlay)closePalette()})
  let paletteIdx=-1
  paletteInput?.addEventListener('input',()=>{paletteIdx=-1;renderPalette(paletteInput.value)})
  paletteInput?.addEventListener('keydown',e=>{
    const items=paletteResults.querySelectorAll('.palette-item')
    if(e.key==='ArrowDown'){e.preventDefault();paletteIdx=Math.min(paletteIdx+1,items.length-1);highlightPalette(items)}
    if(e.key==='ArrowUp'){e.preventDefault();paletteIdx=Math.max(paletteIdx-1,0);highlightPalette(items)}
    if(e.key==='Enter'){e.preventDefault();items[paletteIdx]?.click()}
  })
  function highlightPalette(items){
    items.forEach((el,i)=>el.classList.toggle('highlighted',i===paletteIdx))
    if(items[paletteIdx])items[paletteIdx].scrollIntoView({block:'nearest'})
  }
  function renderPalette(query){
    const q=query.toLowerCase()
    paletteResults.innerHTML=''
    const actions=[]
    if(!q||'new snippet'.includes(q)){actions.push({icon:'file',title:'New Snippet',sub:'Create a new text snippet',action:()=>{closePalette();closeEditor();openEditor()}})}
    if(!q||'browse snippets'.includes(q)){actions.push({icon:'code',title:'Browse Snippets',sub:'View and manage all snippets',action:()=>{closePalette();switchView('snippets')}})}
    if(!q||'dashboard'.includes(q)){actions.push({icon:'grid',title:'Dashboard',sub:'Overview of your snippets',action:()=>{closePalette();switchView('dashboard')}})}
    if(!q||'analytics stats'.includes(q)){actions.push({icon:'bar',title:'Analytics',sub:'Usage statistics and metrics',action:()=>{closePalette();switchView('stats')}})}
    if(!q||'settings preferences'.includes(q)){actions.push({icon:'settings',title:'Settings',sub:'Configure prefix, autocorrect, and more',action:()=>{closePalette();switchView('settings')}})}
    if(!q||'profiles autofill'.includes(q)){actions.push({icon:'user',title:'Profiles',sub:'Manage form autofill profiles',action:()=>{closePalette();switchView('profiles')}})}
    if(!q||'variables env'.includes(q)){actions.push({icon:'terminal',title:'Variables',sub:'Manage environment variables',action:()=>{closePalette();switchView('env')}})}
    if(!q||'presets packs'.includes(q)){actions.push({icon:'book',title:'Preset Packs',sub:'Load predefined snippet collections',action:()=>{closePalette();presetsPanel.style.display='flex'}})}
    if(!q||'wizard'.includes(q)){actions.push({icon:'star',title:'Snippet Wizard',sub:'Guided snippet creation',action:()=>{closePalette();wizardPanel.style.display='flex'}})}
    if(!q||'export'.includes(q)){actions.push({icon:'download',title:'Export Snippets',sub:'Download snippets as JSON',action:()=>{closePalette();exportSnippets()}})}
    if(!q||'import'.includes(q)){actions.push({icon:'upload',title:'Import Snippets',sub:'Import snippets from a file',action:()=>{closePalette();importFile?.click()}})}
    if(!q||'dark light theme toggle'.includes(q)){actions.push({icon:'sun',title:'Toggle Theme',sub:'Switch between light and dark mode',action:()=>{closePalette();themeToggle?.click()}})}
    if(!q||'all snippets'.includes(q)){
      const filtered=snippets.filter(s=>!q||fuzzyScore(q,s.shortcut)>0||fuzzyScore(q,s.expansion)>0).slice(0,5)
      for(const s of filtered){
        actions.push({icon:'snippet',title:s.shortcut,sub:s.expansion.substring(0,40),action:()=>{closePalette();startEdit(s.id)}})
      }
    }
    if(actions.length===0){
      paletteResults.innerHTML='<div class="palette-empty">No results found.</div>'
      return
    }
    paletteIdx=0
    for(const a of actions){
      const el=document.createElement('div')
      el.className='palette-item'
      const iconMap={
        file:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>',
        code:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>',
        grid:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>',
        bar:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>',
        settings:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>',
        user:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>',
        terminal:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>',
        book:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>',
        star:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>',
        download:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>',
        upload:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>',
        sun:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>',
        snippet:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>'
      }
      el.innerHTML='<div class="palette-item-icon">'+(iconMap[a.icon]||'')+'</div><div class="palette-item-text"><div class="palette-item-title">'+a.title+'</div><div class="palette-item-sub">'+a.sub+'</div></div>'
      el.addEventListener('click',a.action)
      el.addEventListener('mousemove',()=>{paletteIdx=[...paletteResults.children].indexOf(el);highlightPalette([...paletteResults.children])})
      paletteResults.appendChild(el)
    }
    highlightPalette([...paletteResults.children])
  }
})