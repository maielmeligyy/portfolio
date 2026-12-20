const filters = document.querySelector('.filters')
const entries = Array.from(document.querySelectorAll('.entry'))
function setGroup(group) {
  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed',String(button.dataset.group === group))
  }
  for (const entry of entries) entry.hidden = group !== 'All' && entry.dataset.category !== group
  document.getElementById('count').textContent = entries.filter(entry=>!entry.hidden).length+' projects'
}
filters.addEventListener('click', event=>{
  const button = event.target.closest('button')
  if (button) setGroup(button.dataset.group)
})
window.addEventListener('hashchange',()=>{
  const target = document.getElementById(location.hash.slice(1))
  if (target && target.matches('.entry[hidden]')) {
    setGroup('All')
    target.scrollIntoView()
  }
})
