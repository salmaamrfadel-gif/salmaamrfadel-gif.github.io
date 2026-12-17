/* Browser-only teaching model. Positions range from closed (0) to open (1). */
class Mixer {
  constructor() {
    this.mode = 'Automatic'
    this.phase = 'Ready'
    this.seconds = 10
    this.elapsed = this.angle = this.inlet = this.outlet = 0
    this.demand = this.paused = this.emergency = false
    this.fault = this.latch = ''
    this.events = []
    this.log('Simulation initialized')
  }
  log(message) {
    this.events.unshift([new Date().toLocaleTimeString('en-GB'), message])
    this.events.length = Math.min(80, this.events.length)
  }
  enter(phase) {
    this.phase = phase
    this.log(phase)
  }
  get idle() { return ['Ready','Complete','Stopped'].includes(this.phase) && !this.latch }
  get closed() { return this.inlet === 0 && this.outlet === 0 }
  get outputs() {
    const p = this.paused || this.latch || this.emergency || this.fault ? '' : this.phase
    return {
      motor: this.closed && ['Mix','Motor'].includes(p),
      extend: p === 'Close' && this.outlet > 0,
      retract: p === 'Discharge' && this.outlet < 1,
      alarm: Boolean(this.latch)
    }
  }
  trip(reason) {
    this.paused = false
    this.latch = reason
    this.enter('Trip')
    this.log(reason)
  }
  command(action, value) {
    if (action === 'emergency') {
      this.emergency = !this.emergency
      if (this.emergency) this.trip('Emergency stop')
      else this.log('E-stop released · reset required')
      return
    }
    if (action === 'fault') {
      this.fault = value
      this.log(value || 'Motor fault cleared')
      if (value && (value !== 'Feedback loss' || ['Mix','Motor'].includes(this.phase))) this.trip(value)
      return
    }
    if (action === 'reset' && !this.fault && !this.emergency) {
      this.latch = ''
      this.elapsed = 0
      this.paused = false
      this.enter('Ready')
      return
    }
    if (this.latch) return this.log('Clear inputs and reset first')
    if (action === 'stop') {
      this.paused = false
      this.enter('Stopped')
    } else if (action === 'demand') {
      this.demand = !this.demand
      this.log('Demand ' + (this.demand ? 'on' : 'off'))
      if (!this.demand && this.mode === 'Automatic' && this.phase === 'Discharge') this.enter('Close')
    } else if (action === 'pause' && !this.idle && this.mode === 'Automatic') {
      this.paused = !this.paused
      this.log(this.paused ? 'Paused' : 'Resumed')
    } else if (!this.idle) {
      this.log('Stop before changing operation')
    } else if (action === 'mode') {
      this.mode = value
      this.elapsed = 0
      this.enter('Ready')
      this.log(value + ' mode')
    } else if (action === 'timer' && Number.isInteger(value) && value >= 1 && value <= 600) {
      this.seconds = value
      this.elapsed = 0
      this.log('Preset · ' + value + ' s')
    } else if (action === 'start') {
      if (!this.closed) return this.log('Start blocked · close both gates')
      if (this.fault) return this.trip(this.fault)
      this.elapsed = 0
      this.enter(this.mode === 'Automatic' ? 'Check' : 'Motor')
    } else if (this.mode === 'Manual' && !this.fault) {
      if (action === 'inlet') this.enter(this.inlet ? 'Lower lid' : 'Raise lid')
      if (action === 'open' && this.outlet < 1 && !this.inlet) this.enter('Discharge')
      if (action === 'close' && this.outlet > 0) this.enter('Close')
    }
  }
  tick(dt) {
    if (this.latch || this.paused || this.idle) return
    if (['Check','Mix','Motor','Verify','Demand'].includes(this.phase) && !this.closed)
      return this.trip('Gate feedback lost')
    if (this.fault) return this.trip(this.fault)
    const q = this.outputs
    if (q.motor) this.angle += dt * 4
    if (q.extend || q.retract)
      this.outlet = Math.max(0, Math.min(1, this.outlet + (q.extend ? -1 : 1) * dt / 1.5))
    switch (this.phase) {
      case 'Check': this.enter('Mix'); break
      case 'Mix':
        this.elapsed = Math.min(this.seconds, this.elapsed + dt)
        if (this.elapsed >= this.seconds) this.enter('Verify')
        break
      case 'Verify': this.enter('Demand'); break
      case 'Demand': if (this.demand) this.enter('Discharge'); break
      case 'Discharge':
        if (this.outlet === 1 && this.mode === 'Manual') this.enter('Ready')
        break
      case 'Close':
        if (!this.outlet) this.enter(this.mode === 'Manual' ? 'Ready' : 'Complete')
        break
      case 'Raise lid':
        this.inlet = Math.min(1, this.inlet + dt)
        if (this.inlet === 1) this.enter('Ready')
        break
      case 'Lower lid':
        this.inlet = Math.max(0, this.inlet - dt)
        if (!this.inlet) this.enter('Ready')
    }
  }
}
if (typeof module !== 'undefined') module.exports = Mixer
