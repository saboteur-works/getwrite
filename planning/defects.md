# Open defects

### D-43: The unreadable-list message says devices are refused before sharing has started

- Area: home-network-sharing
- What happens: when the paired-device list cannot be read and sharing is on but waiting for a restart, App Settings says "every other device is refused until it is repaired". Sharing is not running yet, so nothing is being refused. The owner chose to show the existing "When sharing is turned on, every other device will be refused" message in that state.
- Reproduce: not run; read from the code. Turn sharing on without restarting, make `device-credentials.json` unreadable, and open App Settings.
- Evidence: `frontend/components/Sharing/SharingSettings.tsx` passes `isEnabled || isEffective` to `PairedDevices`; OQ-18 in [paired-device-management.md](../specs/features/paired-device-management.md)
- Found: paired-device-management, 2026-10-10
