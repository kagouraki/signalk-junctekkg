/*
 * SignalK Junctek KG-F Battery Monitor Plugin
 * FINAL – Correct units, correct R50/R51 mapping, SignalK compliant
 */

module.exports = function (app) {
  let unsubscribes = []
  let pluginStarted = false

  const state = {}

  return {
    id: "signalk-junctekkg",
    name: "Junctek KG-F Battery Monitor",
    description:
      "Parse Junctek KG-F battery monitor data from a SignalK stream",

    schema: () => ({
      type: "object",
      required: ["streamName", "monitors"],
      properties: {
        streamName: {
          type: "string",
          default: "bmonitor"
        },
        monitors: {
          type: "array",
          items: {
            type: "object",
            required: ["address", "batteryId", "batteryName"],
            properties: {
              address: { type: "integer", minimum: 1, maximum: 99 },
              batteryId: { type: "string" },
              batteryName: { type: "string" },
              invertCurrent: { type: "boolean", default: false }
            }
          }
        },
        notifications: {
          type: "object",
          properties: {
            enabled: { type: "boolean", default: true }
          }
        }
      }
    }),

    start: function (options) {
      if (pluginStarted) return
      pluginStarted = true

      const streamName = options.streamName
      const notifyEnabled = options.notifications?.enabled !== false

      const monitorsByAddress = {}
      options.monitors.forEach(m => {
        monitorsByAddress[m.address] = m
        state[m.address] = { r50: null, r51: null, lastState: null }
      })

      const handler = (data) => {
        if (typeof data !== "string") return
        const line = data.trim()

        // -------- R50 --------
        if (line.startsWith(":r50=")) {
          const p = line.substring(5).split(",").filter(Boolean)
          const addr = Number(p[0])
          if (!monitorsByAddress[addr]) return

          const direction = Number(p[11])

          let current = Number(p[3]) / 100
          if (direction === 0) current = -current
          if (monitorsByAddress[addr].invertCurrent) current = -current

          state[addr].r50 = {
            voltage: Number(p[2]) / 100,
            current,
            remainingAh: Number(p[4]) / 1000,
            consumedAh: Number(p[5]) / 1000,
            power: current * Number(p[2]) / 100,
            runtimeSeconds: Number(p[7]),
            tempC: Number(p[8]) - 100,
            minutesRemaining: Number(p[12]),
            status: Number (p[10]),
            resistanceOhm: Number(p[13]) / 100
          }

          publish(addr)
        }

        // -------- R51 --------
        if (line.startsWith(":r51=")) {
          const p = line.substring(5).split(",").filter(Boolean)
          const addr = Number(p[0])
          if (!monitorsByAddress[addr]) return

          state[addr].r51 = {
            nominalAh: Number(p[10]) / 10
          }

          publish(addr)
        }
      }

      const publish = (addr) => {
        const s = state[addr]
        if (!s.r50 || !s.r51) return

        const m = monitorsByAddress[addr]
        const base = `electrical.batteries.${m.batteryId}`

        const remainingJ = s.r50.remainingAh * 3600 * s.r50.voltage  //needs joule
        const consumedJ = s.r50.consumedAh * 3600 // needs coulomb
        const nominalJ = s.r51.nominalAh * 3600 * s.r50.voltage //needs joule

        const values = [
          { path: `${base}.voltage`, value: s.r50.voltage },
          { path: `${base}.current`, value: s.r50.current },
          { path: `${base}.power`, value: s.r50.power },
          { path: `${base}.temperature`, value: s.r50.tempC + 273.15 }, //needs Kelvin
          { path: `${base}.internalResistance`, value: s.r50.resistanceOhm },
          { path: `${base}.capacity.remaining`, value: remainingJ },
          { path: `${base}.capacity.remainingAh`, value: s.r50.remainingAh },
          { path: `${base}.lifetimeDischarge`, value: consumedJ },
          { path: `${base}.capacity.nominal`, value: nominalJ },
          { path: `${base}.capacity.nominalAh`, value: s.r51.nominalAh },
          {
            path: `${base}.capacity.stateOfCharge`,
            value: s.r50.remainingAh / s.r51.nominalAh
          },
          {
            path: `${base}.capacity.timeRemaining`,
            value: s.r50.minutesRemaining * 60 //need seconds
          }
        ]

        const stateStr = evaluateState(s)
        values.push({ path: `${base}.state`, value: stateStr })

        app.handleMessage("junctekkg", {
          context: "vessels.self",
          updates: [{ values }]
        })

        if (notifyEnabled && s.lastState !== stateStr) {
          publishNotification(m.batteryId, stateStr)
          s.lastState = stateStr
        }
      }

      const evaluateState = (s) => {
      
        switch (s.r50.status) {
          case 0:
            return "normal"
            
          case 1:
            return "overVoltage"
            
          case 2:
            return "overCurrent"
            
          case 3:
            return "underVoltage"
            
          case 6:
            return "overTemp"
            
          case 255:
            return "Off"
            
          default:
            return "Error"
            
        }
      }

      const publishNotification = (id, state) => {
        app.handleMessage("junctekkg", {
          updates: [{
            values: [{
              path: `notifications.batteries.${id}`,
              value: {
                state: state === "normal" ? "normal" : "alarm",
                message: `Battery ${id} state: ${state}`,
                method: ["visual"]
              }
            }]
          }]
        })
      }

      app.on(streamName, handler)
      unsubscribes.push(() => app.removeListener(streamName, handler))
    },

    stop: function () {
      unsubscribes.forEach(fn => { try { fn() } catch (e) {} })
      unsubscribes = []
      pluginStarted = false
    }
  }
}
