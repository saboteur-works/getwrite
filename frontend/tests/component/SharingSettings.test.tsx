/**
 * Desktop sharing controls (Feature 75, Task 20). A fake bridge is installed
 * on `window` the way `preload.ts` does it; every method the interface
 * declares is filled.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SharingSettings from "../../components/Sharing/SharingSettings";
import WorkspaceLocationSettings from "../../components/preferences/WorkspaceLocationSettings";
import {
  NO_NETWORK_ADDRESS,
  PAIRING_CODE_ANNOUNCE_EXPIRED,
  PAIRING_CODE_ANNOUNCE_GENERATED,
  PAIRING_CODE_EXPIRED,
  SHARING_BLOCKED_BY_HOSTED_AUTH,
  SHARING_CHANGE_ERROR,
  SHARING_CODE_ERROR,
  SHARING_HEADING,
  SHARING_IS_ON,
  SHARING_RESTARTING,
  SHARING_RESTART_BUTTON,
  SHARING_RESTART_TO_APPLY,
  SHARING_STATEMENT_AVAILABILITY,
  SHARING_STATEMENT_UNENCRYPTED,
  SHARING_STATUS_ERROR,
} from "../../components/Sharing/sharing-copy";
import {
  LIMITS_UNREADABLE,
  PAIRED_DEVICES_HEADING,
  PAIRED_DEVICES_UNREADABLE,
  PAIRED_DEVICES_UNREADABLE_SHARING_OFF,
  pairedDeviceLocation,
} from "../../components/Sharing/sharing-copy";
import type {
  DesktopBridge,
  ListPairedDevicesResult,
  PairingCodeInfo,
  SharingStatus,
} from "../../src/lib/desktop-bridge";

const ALL_ON_SUMMARY =
  "Paired devices cannot delete projects, unlock, lock, change encryption or permanently delete.";
const ALL_LIMITS_ON = {
  kind: "ok" as const,
  limits: {
    projectDeletion: true,
    unlocking: true,
    locking: true,
    encryptionChanges: true,
    permanentDeletion: true,
  },
  storeDirectory: "/userdata",
};

const OFF: SharingStatus = {
  enabled: false,
  effective: false,
  blockedByHostedAuth: false,
  addresses: [],
  credentialStore: "missing",
  port: 4100,
};
const ON: SharingStatus = {
  ...OFF,
  enabled: true,
  effective: true,
  addresses: ["http://192.168.1.20:4100", "http://10.0.0.5:4100"],
  credentialStore: "ok",
};

type Fake = { bridge: DesktopBridge } & {
  [K in keyof DesktopBridge]: ReturnType<typeof vi.fn>;
};

function installBridge(
  status: SharingStatus,
  overrides: Partial<Record<keyof DesktopBridge, unknown>> = {},
): Fake {
  const fake = {
    getWorkspaceDir: vi.fn(async () => "/ws"),
    chooseWorkspaceDir: vi.fn(async () => ({ ok: true, projectsDir: "/new" })),
    restart: vi.fn(async () => undefined),
    chooseScrivenerSource: vi.fn(async () => ({ ok: false, cancelled: true })),
    startScrivenerImport: vi.fn(),
    chooseDocxFile: vi.fn(async () => ({ ok: false, cancelled: true })),
    chooseDocxFolder: vi.fn(async () => ({ ok: false, cancelled: true })),
    startDocxImport: vi.fn(),
    getGlobalNoiseWords: vi.fn(async () => []),
    setGlobalNoiseWords: vi.fn(async () => ({ ok: true })),
    getSharingStatus: vi.fn(async () => status),
    setSharingEnabled: vi.fn(async () => undefined),
    generatePairingCode: vi.fn(
      async (): Promise<PairingCodeInfo> => ({
        code: "123456",
        generatedAt: Date.now(),
        expiresAt: Date.now() + 5 * 60 * 1000,
      }),
    ),
    getPairingCode: vi.fn(async () => null),
    listPairedDevices: vi.fn(
      async (): Promise<ListPairedDevicesResult> => ({
        kind: "missing",
        devices: [],
        storeDirectory: "/store",
      }),
    ),
    renamePairedDevice: vi.fn(async () => ({ kind: "ok" })),
    revokePairedDevice: vi.fn(async () => ({ kind: "ok" })),
    ...overrides,
  };
  (window as unknown as Record<string, unknown>).getwriteDesktop = fake;
  return {
    ...fake,
    bridge: fake as unknown as DesktopBridge,
  } as unknown as Fake;
}

beforeEach(() => {
  delete (window as unknown as Record<string, unknown>).getwriteDesktop;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete (window as unknown as Record<string, unknown>).getwriteDesktop;
});

describe("SharingSettings", () => {
  it("renders nothing without a bridge", () => {
    const { container } = render(<SharingSettings />);
    expect(container).toBeEmptyDOMElement();
  });

  it("with sharing off shows a labelled switch and no 'on' statements", async () => {
    installBridge(OFF);
    render(<SharingSettings />);
    const sw = await screen.findByRole("switch", {
      name: /share my projects/i,
    });
    expect(sw).not.toBeChecked();
    expect(screen.queryByText(SHARING_IS_ON)).toBeNull();
    expect(screen.queryByText(SHARING_STATEMENT_UNENCRYPTED)).toBeNull();
    expect(screen.queryByText(/^Paired devices (can|cannot) /)).toBeNull();
  });

  it("turning on records the flag and shows statements, note and restart to apply", async () => {
    const fake = installBridge(OFF, {
      getSharingLimits: vi.fn(async () => ALL_LIMITS_ON),
    });
    render(<SharingSettings />);
    await userEvent.click(await screen.findByRole("switch"));
    expect(fake.setSharingEnabled).toHaveBeenCalledWith(true);
    expect(
      await screen.findByText(SHARING_STATEMENT_UNENCRYPTED),
    ).toBeInTheDocument();
    expect(
      screen.getByText(SHARING_STATEMENT_AVAILABILITY),
    ).toBeInTheDocument();
    expect(await screen.findByText(ALL_ON_SUMMARY)).toBeInTheDocument();
    expect(screen.getByText(SHARING_RESTART_TO_APPLY)).toBeInTheDocument();
    expect(screen.getByText(SHARING_RESTART_TO_APPLY)).toHaveTextContent(
      /restart to apply/i,
    );
    expect(fake.restart).not.toHaveBeenCalled();
    expect(
      screen.getByRole("switch", { name: /share my projects/i }),
    ).toBeChecked();
  });

  it("commits the restarting message to the DOM before restart() is called", async () => {
    let textAtCall: string | null = null;
    const fake = installBridge(OFF, {
      restart: vi.fn(async () => {
        textAtCall = document.body.textContent;
      }),
    });
    render(<SharingSettings />);
    await userEvent.click(await screen.findByRole("switch"));
    await userEvent.click(
      await screen.findByRole("button", { name: SHARING_RESTART_BUTTON }),
    );
    await vi.waitFor(() => expect(fake.restart).toHaveBeenCalledTimes(1));
    expect(textAtCall).toContain(SHARING_RESTARTING);
  });

  it("one restart applies a pending sharing change and a pending workspace change", async () => {
    const fake = installBridge(OFF);
    render(
      <>
        <WorkspaceLocationSettings />
        <SharingSettings />
      </>,
    );
    await userEvent.click(
      await screen.findByRole("button", { name: /change folder/i }),
    );
    await screen.findByText("/new");
    await userEvent.click(await screen.findByRole("switch"));
    const section = screen.getByRole("region", { name: SHARING_HEADING });
    await userEvent.click(
      await within(section).findByRole("button", {
        name: SHARING_RESTART_BUTTON,
      }),
    );
    await vi.waitFor(() => expect(fake.restart).toHaveBeenCalledTimes(1));
    expect(fake.chooseWorkspaceDir).toHaveBeenCalledTimes(1);
    expect(fake.setSharingEnabled).toHaveBeenCalledWith(true);
  });

  it("when effective shows 'Sharing is on', both statements, the note and every address", async () => {
    installBridge(ON, { getSharingLimits: vi.fn(async () => ALL_LIMITS_ON) });
    render(<SharingSettings />);
    expect(await screen.findByText(SHARING_IS_ON)).toBeInTheDocument();
    expect(screen.getByText(SHARING_STATEMENT_UNENCRYPTED)).toBeInTheDocument();
    expect(
      screen.getByText(SHARING_STATEMENT_AVAILABILITY),
    ).toBeInTheDocument();
    expect(await screen.findByText(ALL_ON_SUMMARY)).toBeInTheDocument();
    const items = within(
      screen.getAllByRole("list")[0] as HTMLElement,
    ).getAllByRole("listitem");
    expect(items.map((i: HTMLElement) => i.textContent)).toEqual(ON.addresses);
  });

  it("says plainly when there is no address", async () => {
    installBridge({ ...ON, addresses: [] });
    render(<SharingSettings />);
    expect(await screen.findByText(NO_NETWORK_ADDRESS)).toBeInTheDocument();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("generates a code, counts down each second, then shows an expired state with announcements", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    const t0 = Date.now();
    installBridge(ON, {
      generatePairingCode: vi.fn(async () => ({
        code: "654321",
        generatedAt: t0,
        expiresAt: t0 + 5 * 60 * 1000,
      })),
    });
    render(<SharingSettings />);
    const btn = await screen.findByRole("button", {
      name: /show a pairing code/i,
    });
    await act(async () => {
      fireEvent.click(btn);
    });
    expect(screen.getByText("654321")).toBeInTheDocument();
    expect(screen.getByText(/expires in 5:00/i)).toBeInTheDocument();
    const live = document.querySelector('[aria-live="polite"]');
    expect(live).toHaveTextContent(PAIRING_CODE_ANNOUNCE_GENERATED);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText(/expires in 4:59/i)).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(5 * 60 * 1000);
    });
    expect(screen.getByText(PAIRING_CODE_EXPIRED)).toBeInTheDocument();
    expect(live).toHaveTextContent(PAIRING_CODE_ANNOUNCE_EXPIRED);
    expect(
      screen.getByRole("button", { name: /generate a new code/i }),
    ).toBeInTheDocument();
  });

  it("hosted-auth block shows the message and no 'sharing is on' text", async () => {
    installBridge({ ...OFF, enabled: true, blockedByHostedAuth: true });
    render(<SharingSettings />);
    expect(
      await screen.findByText(SHARING_BLOCKED_BY_HOSTED_AUTH),
    ).toBeInTheDocument();
    expect(screen.queryByText(SHARING_IS_ON)).toBeNull();
    expect(screen.queryByText(SHARING_STATEMENT_UNENCRYPTED)).toBeNull();
  });

  it("says in text, once, when the paired-device store is corrupt", async () => {
    installBridge(
      { ...ON, credentialStore: "corrupt" },
      {
        listPairedDevices: vi.fn(
          async (): Promise<ListPairedDevicesResult> => ({
            kind: "corrupt",
            storeDirectory: "/store",
          }),
        ),
      },
    );
    render(<SharingSettings />);
    expect(
      await screen.findByText(PAIRED_DEVICES_UNREADABLE),
    ).toBeInTheDocument();
    expect(
      screen.getByText(pairedDeviceLocation("/store")),
    ).toBeInTheDocument();
  });

  it("shows an explicit error when the status cannot be read", async () => {
    installBridge(OFF, {
      getSharingStatus: vi.fn(async () => {
        throw new Error("boom");
      }),
    });
    render(<SharingSettings />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      SHARING_STATUS_ERROR,
    );
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("shows an error and leaves the switch unchanged when recording fails", async () => {
    installBridge(OFF, {
      setSharingEnabled: vi.fn(async () => {
        throw new Error("boom");
      }),
    });
    render(<SharingSettings />);
    await userEvent.click(await screen.findByRole("switch"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      SHARING_CHANGE_ERROR,
    );
    expect(screen.getByRole("switch")).not.toBeChecked();
  });

  it("shows an error and no stale code when generating fails", async () => {
    installBridge(ON, {
      generatePairingCode: vi.fn(async () => {
        throw new Error("boom");
      }),
    });
    render(<SharingSettings />);
    await userEvent.click(
      await screen.findByRole("button", { name: /show a pairing code/i }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      SHARING_CODE_ERROR,
    );
  });

  it("uses no red class or token", async () => {
    installBridge(ON);
    const { container } = render(<SharingSettings />);
    await screen.findByText(SHARING_IS_ON);
    expect(container.innerHTML).not.toMatch(/(^|[\s"'-])red(-|\s|"|')/);
  });

  it("is operable by keyboard", async () => {
    const fake = installBridge(OFF);
    const user = userEvent.setup();
    render(<SharingSettings />);
    const sw = await screen.findByRole("switch");
    await user.tab();
    expect(sw).toHaveFocus();
    await user.keyboard(" ");
    expect(fake.setSharingEnabled).toHaveBeenCalledWith(true);
    const restart = await screen.findByRole("button", {
      name: SHARING_RESTART_BUTTON,
    });
    await user.tab();
    expect(restart).toHaveFocus();
    await user.keyboard("{Enter}");
    await vi.waitFor(() => expect(fake.restart).toHaveBeenCalledTimes(1));
  });

  describe("paired devices section (Feature 76, Task 9)", () => {
    const DEVICE = {
      id: "dev-1",
      name: "Safari on iPad",
      createdAt: "2026-10-01T14:30:00.000Z",
    };
    const withDevices = (): ListPairedDevicesResult => ({
      kind: "ok",
      devices: [DEVICE],
      storeDirectory: "/store",
    });
    const corrupt = (): ListPairedDevicesResult => ({
      kind: "corrupt",
      storeDirectory: "/store",
    });

    it("shows no device list with sharing off and no store", async () => {
      installBridge(OFF);
      render(<SharingSettings />);
      await screen.findByRole("switch");
      await act(async () => {});
      expect(screen.queryByText(PAIRED_DEVICES_HEADING)).toBeNull();
    });

    it("shows the list with sharing off when the store holds a device (FR-20)", async () => {
      installBridge(OFF, {
        listPairedDevices: vi.fn(async () => withDevices()),
      });
      render(<SharingSettings />);
      expect(await screen.findByText("Safari on iPad")).toBeInTheDocument();
      expect(screen.getByText(PAIRED_DEVICES_HEADING)).toBeInTheDocument();
    });

    it("shows the section when sharing is enabled but not yet in effect", async () => {
      installBridge({ ...OFF, enabled: true });
      render(<SharingSettings />);
      expect(
        await screen.findByText(PAIRED_DEVICES_HEADING),
      ).toBeInTheDocument();
    });

    it("shows the section when sharing is in effect", async () => {
      installBridge(ON);
      render(<SharingSettings />);
      expect(
        await screen.findByText(PAIRED_DEVICES_HEADING),
      ).toBeInTheDocument();
    });

    it.each<[string, SharingStatus, string, string]>([
      [
        "on but waiting for a restart",
        { ...OFF, enabled: true, credentialStore: "corrupt" },
        PAIRED_DEVICES_UNREADABLE_SHARING_OFF,
        PAIRED_DEVICES_UNREADABLE,
      ],
      [
        "off but still running until a restart",
        { ...ON, enabled: false, credentialStore: "corrupt" },
        PAIRED_DEVICES_UNREADABLE,
        PAIRED_DEVICES_UNREADABLE_SHARING_OFF,
      ],
    ])(
      "with sharing %s, says devices are refused only if sharing is running (D-43)",
      async (_label, status, shown, hidden) => {
        installBridge(status, {
          listPairedDevices: vi.fn(async () => ({
            kind: "corrupt",
            storeDirectory: "/userdata",
          })),
        });
        render(<SharingSettings />);
        expect(await screen.findByText(shown)).toBeInTheDocument();
        expect(screen.queryByText(hidden)).toBeNull();
      },
    );

    it("shows the unreadable text in both sharing states with the state-appropriate wording (FR-18, OQ-17)", async () => {
      installBridge(ON, { listPairedDevices: vi.fn(async () => corrupt()) });
      render(<SharingSettings />);
      expect(
        await screen.findByText(PAIRED_DEVICES_UNREADABLE),
      ).toBeInTheDocument();
      expect(
        screen.getByText(pairedDeviceLocation("/store")),
      ).toBeInTheDocument();
      cleanup();
      installBridge(OFF, { listPairedDevices: vi.fn(async () => corrupt()) });
      render(<SharingSettings />);
      expect(
        await screen.findByText(PAIRED_DEVICES_UNREADABLE_SHARING_OFF),
      ).toBeInTheDocument();
      expect(
        screen.getByText(pairedDeviceLocation("/store")),
      ).toBeInTheDocument();
      expect(screen.queryByText(PAIRED_DEVICES_UNREADABLE)).toBeNull();
      expect(screen.getByText(PAIRED_DEVICES_HEADING)).toBeInTheDocument();
    });

    it.each([
      ["in effect", ON],
      ["enabled and pending restart", { ...OFF, enabled: true }],
      ["off", OFF],
    ] as const)(
      "shows exactly one unreadable-store message with sharing %s when status and list both report corrupt",
      async (_label, base) => {
        installBridge(
          { ...base, credentialStore: "corrupt" },
          { listPairedDevices: vi.fn(async () => corrupt()) },
        );
        render(<SharingSettings />);
        await screen.findByText(pairedDeviceLocation("/store"));
        expect(
          screen.queryAllByText(/paired devices (cannot be read|is damaged)/),
        ).toHaveLength(1);
      },
    );

    it("shows nothing extra with sharing off and a missing store", async () => {
      installBridge(OFF);
      render(<SharingSettings />);
      await screen.findByRole("switch");
      await act(async () => {});
      expect(screen.queryByText(PAIRED_DEVICES_HEADING)).toBeNull();
      expect(
        screen.queryAllByText(/paired devices (cannot be read|is damaged)/),
      ).toHaveLength(0);
    });
  });
});

describe("SharingSettings limit switches (Feature 77, Task 23)", () => {
  const limits = {
    kind: "ok" as const,
    limits: {
      projectDeletion: true,
      unlocking: true,
      locking: true,
      encryptionChanges: true,
      permanentDeletion: true,
    },
    storeDirectory: "/userdata",
  };

  it("shows the five limit switches beside the sharing switch when sharing is in effect", async () => {
    installBridge(ON, {
      getSharingLimits: vi.fn(async () => limits),
      setSharingLimit: vi.fn(async () => ({ kind: "ok" })),
    });
    render(<SharingSettings />);
    expect(
      await screen.findByRole("switch", { name: "Limit unlocking" }),
    ).toBeChecked();
    expect(screen.getAllByRole("switch")).toHaveLength(6);
  });

  it("shows no limit switches with sharing off, no devices and a readable store", async () => {
    const fake = installBridge(OFF, {
      getSharingLimits: vi.fn(async () => limits),
      setSharingLimit: vi.fn(async () => ({ kind: "ok" })),
    });
    render(<SharingSettings />);
    await screen.findByRole("switch", { name: /share my projects/i });
    await vi.waitFor(() => expect(fake.getSharingLimits).toHaveBeenCalled());
    expect(screen.getAllByRole("switch")).toHaveLength(1);
  });

  it("shows the limits-file message when the limits file is unreadable", async () => {
    installBridge(OFF, {
      getSharingLimits: vi.fn(async () => ({ ...limits, kind: "unreadable" })),
      setSharingLimit: vi.fn(async () => ({ kind: "ok" })),
    });
    render(<SharingSettings />);
    expect(await screen.findByText(LIMITS_UNREADABLE)).toBeInTheDocument();
  });
});

describe("SharingSettings limits summary (Feature 77, Task 24)", () => {
  const SOME_OFF = {
    ...ALL_LIMITS_ON,
    limits: { ...ALL_LIMITS_ON.limits, unlocking: false, locking: false },
  };

  it("never shows the retired interim sentence", async () => {
    installBridge(ON, { getSharingLimits: vi.fn(async () => ALL_LIMITS_ON) });
    render(<SharingSettings />);
    await screen.findByText(ALL_ON_SUMMARY);
    expect(screen.queryByText(/can also lock, unlock and delete/)).toBeNull();
  });

  it("lists what paired devices can do when some limits are off", async () => {
    installBridge(ON, { getSharingLimits: vi.fn(async () => SOME_OFF) });
    render(<SharingSettings />);
    expect(
      await screen.findByText(
        "Paired devices can unlock and lock. They cannot delete projects, change encryption or permanently delete.",
      ),
    ).toBeInTheDocument();
  });

  it("reads an unreadable limits file as all on", async () => {
    installBridge(ON, {
      getSharingLimits: vi.fn(async () => ({
        ...SOME_OFF,
        kind: "unreadable",
      })),
    });
    render(<SharingSettings />);
    expect(await screen.findByText(ALL_ON_SUMMARY)).toBeInTheDocument();
  });

  it("says it could not read the limits when the read fails, never 'no limits'", async () => {
    installBridge(ON, {
      getSharingLimits: vi.fn(async () => {
        throw new Error("boom");
      }),
    });
    render(<SharingSettings />);
    expect(
      await screen.findByText(
        "What paired devices can do could not be read, so it is not known here.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Paired devices (can|cannot) /)).toBeNull();
  });

  it("follows a switch change so the summary and the switches agree", async () => {
    let current = ALL_LIMITS_ON;
    installBridge(ON, {
      getSharingLimits: vi.fn(async () => current),
      setSharingLimit: vi.fn(async () => {
        current = { ...current, limits: { ...current.limits, locking: false } };
        return { kind: "ok" };
      }),
    });
    render(<SharingSettings />);
    await userEvent.click(
      await screen.findByRole("switch", { name: "Limit locking" }),
    );
    expect(
      await screen.findByText(
        "Paired devices can lock. They cannot delete projects, unlock, change encryption or permanently delete.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("switch", { name: "Limit locking" }),
    ).not.toBeChecked();
  });
});
