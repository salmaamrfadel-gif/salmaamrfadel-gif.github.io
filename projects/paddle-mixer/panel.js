const m = new Mixer()
const el = id => document.getElementById(id)
const stages = ['Check','Mix','Verify','Demand','Discharge','Close','Complete']
const hints = {
  Ready:'Choose a preset and press Start. The batch is assumed loaded.',
  Check:'Checking both gate limits.', Mix:'Mixing with both gates closed.',
  Verify:'Checking gate limits after mixing.', Demand:'Switch demand on to discharge.',
  Discharge:'Switch demand off to close the outlet.', Close:'Waiting for the closed limit.',
  Complete:'Batch complete. Press Start for a new batch.', Stopped:'Stopped. Start begins a fresh cycle.'
}
for (const name of ['start','stop','pause','reset','emergency','demand','inlet','open','close'])
  el(name).onclick = () => { m.command(name); render() }
for (const mode of ['Automatic','Manual'])
  el(mode === 'Manual' ? 'manual' : 'auto').onclick = () => { m.command('mode',mode); render() }
el('fault').onchange = e => { m.command('fault',e.target.value); render() }
el('preset').onchange = e => {
  m.command('timer',e.target.valueAsNumber)
  e.target.value = m.seconds
  render()
}
el('sequence').innerHTML = stages.map(s => '<span>'+s+'</span>').join('')
el('paddles').innerHTML = Array.from({length:9},(_,i) =>
  '<g transform="translate('+(219+i*40)+' 191)"><path fill="#3ecbb6" stroke="#92f3e5" d="M-5 -64H7L12 -28H4V28H8L12 64H-5L-11 28H-4V-28H-10Z"/><rect x="-9" y="-10" width="18" height="20" rx="3"/></g>').join('')
const inputs = ['Inlet closed','Outlet closed','Outlet open','Demand','E-stop','Overload','Motor trip','Run feedback']
const outputs = ['Motor run','Retract / open','Extend / close','Alarm']
el('signals').innerHTML = inputs.map((name,i) =>
  '<tr><td>'+name+'</td><td></td><td>'+(outputs[i] || '—')+'</td><td></td></tr>').join('')
let lastEvent
function render() {
  const q = m.outputs, manual = m.mode === 'Manual', locked = !!m.latch
  const p = m.phase, pos = x => x === 0 ? 'CLOSED' : x === 1 ? 'OPEN' : Math.round(x*100)+'% OPEN'
  const say = (id,text) => { if (el(id).textContent !== text) el(id).textContent = text }
  say('status',locked ? 'TRIPPED' : m.paused ? 'PAUSED' : p.toUpperCase())
  el('status').className = locked ? 'trip' : ''
  say('hint',locked ? m.latch+' · Release E-stop, clear motor faults, then Reset. Start separately.'
    : m.paused ? 'Outputs held off. Resume to continue.'
    : m.idle && !m.closed ? 'Close both gates in Manual before starting.'
    : manual ? 'Start runs the motor continuously. Stop before moving gates.' : hints[p])
  el('jog').hidden = !manual
  el('timing').hidden = manual
  el('sequence').style.display = manual ? 'none' : ''
  for (const [i,node] of Array.from(el('sequence').children).entries())
    node.className = stages[i] === p ? 'on' : i < stages.indexOf(p) ? 'past' : ''
  for (const [id,v] of [['auto',!manual],['manual',manual],['demand',m.demand]])
    el(id).setAttribute('aria-pressed',String(v))
  for (const id of ['auto','manual','preset','start','inlet','open','close']) el(id).disabled = !m.idle
  el('open').disabled ||= !!m.inlet || m.outlet === 1
  el('close').disabled ||= !m.outlet
  el('start').disabled ||= !m.closed
  el('pause').disabled = manual || m.idle || locked
  el('stop').disabled = m.idle || locked
  el('reset').disabled = !!m.fault || m.emergency
  el('demand').disabled = locked
  say('pause',m.paused ? 'Resume' : 'Pause')
  say('inlet',m.inlet ? 'Close input gate' : 'Open input gate')
  say('emergency',m.emergency ? 'Release E-stop' : 'Emergency stop')
  say('demand','Downstream demand · '+(m.demand ? 'ON' : 'OFF'))
  say('time',(m.seconds-m.elapsed).toFixed(1)+' s')
  el('progress').value = m.elapsed/m.seconds
  say('input',pos(m.inlet))
  say('output',pos(m.outlet))
  say('drive',q.motor ? 'RUNNING' : 'OFF')
  const transform = (id,s) => el(id).setAttribute('transform',s)
  transform('lid','rotate('+m.inlet*11+' 577 94)')
  transform('fan','rotate('+m.angle*57.296+' 57 191)')
  transform('door','translate('+(-105*m.outlet)+' 0)')
  const reach = 225 - 105*m.outlet
  transform('ram','translate(110 322) rotate('+(-Math.atan2(21,reach)*180/Math.PI)+')')
  transform('rod','scale('+Math.hypot(reach,21)+' 1)')
  for (const [i,g] of Array.from(el('paddles').children).entries())
    g.firstChild.setAttribute('transform','scale(1 '+Math.cos(m.angle+i*.66)+')')
  el('flow').style.opacity = p === 'Discharge' && !manual && !m.paused ? m.outlet : 0
  el('flow').style.strokeDashoffset = -performance.now()/40
  const values = [!m.inlet,!m.outlet,m.outlet===1,m.demand,m.emergency,m.fault==='Overload',m.fault==='Motor trip',q.motor && m.fault!=='Feedback loss']
  values.forEach((v,i) => {
    const cells = el('signals').rows[i].cells
    function lamp(cell,on) {
      cell.className = on ? 'on' : ''
      cell.textContent = on ? '● ON' : '○ OFF'
    }
    lamp(cells[1],v)
    if (i < outputs.length) lamp(cells[3],Object.values(q)[i])
  })
  if (lastEvent !== m.events[0]) {
    lastEvent = m.events[0]
    el('events').innerHTML = m.events.map(([t,msg])=>'<div><time>'+t+'</time>'+msg+'</div>').join('')
    el('events').scrollTop = 0
  }
}
render()
setInterval(()=>{ if (!m.idle && !m.paused && !m.latch) { m.tick(.05); render() } },50)
