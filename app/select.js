"use strict"
// Themed dropdowns. The native <select> stays in the page (hidden) and keeps its value and
// change events, so every handler and test that reads it works unchanged; this only
// replaces how it looks and opens. Long lists get a search box.
let openMenu=null

function syncSelects(root=document){
  for(const select of root.querySelectorAll("select:not([multiple])")){
    if(!select.dataset.themed){
      select.dataset.themed="1"
      select.classList.add("native-select")
      select.tabIndex=-1
      const button=document.createElement("button")
      button.type="button"
      button.className="select-button"
      button.setAttribute("aria-haspopup","listbox")
      button.setAttribute("aria-label",select.getAttribute("aria-label")||select.closest("label")?.firstChild?.textContent?.trim()||"Choose")
      button.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();toggleMenu(select,button)})
      button.addEventListener("keydown",event=>{
        if(["ArrowDown","ArrowUp"].includes(event.key)&&!openMenu){event.preventDefault();step(select,event.key==="ArrowDown"?1:-1)}
      })
      select.after(button)
      select.themedButton=button
    }
    const button=select.themedButton
    const option=select.options[select.selectedIndex]
    const label=option?option.textContent:""
    // Write only on change: the label update is itself a DOM mutation the observer sees.
    if(button.textContent!==label)button.textContent=label
    if(button.disabled!==select.disabled)button.disabled=select.disabled
  }
}

function step(select,delta){
  const options=[...select.options]
  let i=select.selectedIndex
  do{i+=delta}while(options[i]?.disabled)
  if(!options[i])return
  select.selectedIndex=i
  select.dispatchEvent(new Event("change",{bubbles:true}))
  syncSelects()
}

function closeMenu(refocus=false){
  if(!openMenu)return
  openMenu.menu.remove()
  openMenu.button.setAttribute("aria-expanded","false")
  const button=openMenu.button
  openMenu=null
  // Return focus only after keyboard use; after a tap it would leave a ring on the button.
  if(refocus)button.focus({preventScroll:true})
}

// Below the button if it fits, otherwise above; full width on narrow screens.
function placeMenu(menu,button){
  const r=button.getBoundingClientRect(), gap=6
  const width=Math.max(r.width,Math.min(300,innerWidth-24))
  const left=Math.min(Math.max(12,r.left),innerWidth-width-12)
  menu.style.width=width+"px"
  menu.style.left=left+"px"
  menu.style.top=menu.style.bottom=""
  const below=innerHeight-r.bottom-gap-12, above=r.top-gap-12
  if(below>=220||below>=above){menu.style.top=(r.bottom+gap)+"px";menu.style.maxHeight=Math.max(160,below)+"px"}
  else{menu.style.bottom=(innerHeight-r.top+gap)+"px";menu.style.maxHeight=Math.max(160,above)+"px"}
}

function toggleMenu(select,button){
  if(openMenu){const same=openMenu.select===select;closeMenu();if(same)return}
  const menu=document.createElement("div")
  menu.className="select-menu"
  menu.setAttribute("role","listbox")
  const options=[...select.options]
  const search=options.length>12?Object.assign(document.createElement("input"),{type:"search",placeholder:"Search…",className:"select-search"}):null
  const list=document.createElement("div")
  list.className="select-options"
  function fill(filter=""){
    const q=fold(filter)
    list.replaceChildren(...options.filter(o=>!q||fold(o.textContent).includes(q)||o.value===q).map(o=>{
      const item=document.createElement("button")
      item.type="button"
      item.setAttribute("role","option")
      item.textContent=o.textContent
      item.disabled=o.disabled
      item.setAttribute("aria-selected",String(o.selected))
      item.addEventListener("click",event=>{
        event.stopPropagation()
        select.value=o.value
        closeMenu()
        select.dispatchEvent(new Event("change",{bubbles:true}))
        syncSelects()
      })
      return item
    }))
  }
  fill()
  if(search){
    search.addEventListener("input",()=>fill(search.value))
    search.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();list.querySelector("button:not(:disabled)")?.click()}})
    menu.append(search)
  }
  menu.append(list)
  document.body.append(menu)
  placeMenu(menu,button)
  button.setAttribute("aria-expanded","true")
  openMenu={select,button,menu,width:innerWidth}
  const current=list.querySelector('[aria-selected="true"]')
  current?.scrollIntoView({block:"nearest"})
  // Typing into the search box suits a keyboard; on touch screens it would pop up the keyboard.
  ;((matchMedia("(hover: hover)").matches&&search)||current||list.querySelector("button"))?.focus({preventScroll:true})
}

document.addEventListener("click",event=>{if(openMenu&&!openMenu.menu.contains(event.target))closeMenu()})
document.addEventListener("keydown",event=>{
  if(!openMenu)return
  if(event.key==="Escape"){event.preventDefault();closeMenu(true)}
  else if(["ArrowDown","ArrowUp"].includes(event.key)){
    event.preventDefault()
    const items=[...openMenu.menu.querySelectorAll(".select-options button:not(:disabled)")]
    const i=items.indexOf(document.activeElement)
    items[Math.max(0,Math.min(items.length-1,i+(event.key==="ArrowDown"?1:-1)))]?.focus()
  }
})
// The on-screen keyboard (tapping the search box on a phone) changes only the height:
// keep the menu open and fit it to the space left. A width change closes it.
addEventListener("resize",()=>{
  if(!openMenu)return
  if(innerWidth!==openMenu.width)closeMenu()
  else placeMenu(openMenu.menu,openMenu.button)
})
// Pages are redrawn with innerHTML; theme new dropdowns and refresh labels after each change.
new MutationObserver(()=>{
  // A redraw that removes the open dropdown also closes its menu.
  if(openMenu&&!openMenu.select.isConnected){openMenu.menu.remove();openMenu=null}
  syncSelects()
}).observe(document.body,{childList:true,subtree:true})
syncSelects()
