# signalk-junctekkg
SignalK plugin for Junctek KG-F battery monitor (RS485)
=======
# SignalK Junctek KG-F Battery Monitor

SignalK plugin for Junctek KG-F battery monitors using RS485 data streams.

## Features
- Supports multiple battery monitors
- Uses standard SignalK electrical.batteries paths
- Correct SI units (Coulombs, Volts, Amps, Watts)
- Computes SOC client-side
- Publishes battery state and notifications

## Requirements
- SignalK Server v2+
- RS485 data stream already ingested into SignalK

## Configuration
- Dump all RS485 steams from every junctek KG you want to use in an event
- Select the input stream
- Define one or more battery monitors by RS485 address

## Paths published
- electrical.batteries.<id>.capacity.nominal
- electrical.batteries.<id>.capacity.nominalAh
- electrical.batteries.<id>.capacity.remaining
- electrical.batteries.<id>.capacity.remainingAh
- electrical.batteries.<id>.capacity.stateOfCharge
- electrical.batteries.<id>.capacity.timeRemaining
- electrical.batteries.<id>.current
- electrical.batteries.<id>.internalResistance
- electrical.batteries.<id>.lifetimeDischarge
- electrical.batteries.<id>.power
- electrical.batteries.<id>.state
- electrical.batteries.<id>.temperature
- electrical.batteries.<id>.voltage
- notifications.batteries.<id>

## Supported hardware
Tested with usb to rs485 adapter to openplotter and junctek KG110F from aliexpress

## License
Apache-2.0
