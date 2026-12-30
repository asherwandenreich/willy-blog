"use client";

import { setUiSetting, useUiSettings } from "./uiSettings";
import { setDarkMode, useDarkMode } from "./darkmode";

// Apple-style on/off switch: a real checkbox underneath, so keyboards and screen readers just work.
function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
    return (
        <label className="flex w-fit items-center gap-3 py-1.5 cursor-pointer select-none">
            <span className="w-11 text-sm">{label}</span>
            <input
                type="checkbox"
                role="switch"
                className="peer sr-only"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
            />
            <span
                aria-hidden
                className="relative h-6 w-11 shrink-0 rounded-full bg-zinc-300 dark:bg-zinc-700 transition-colors duration-300
                    peer-checked:bg-green-500 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-green-500
                    after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow
                    after:transition-transform after:duration-300 after:ease-[cubic-bezier(.3,.7,.4,1)] peer-checked:after:translate-x-5"
            />
        </label>
    );
}

// The switches in the ☰ button's panel (components/NavBar.tsx)
export default function UiMenu() {
    const settings = useUiSettings();
    const dark = useDarkMode();
    return (<>
        {/* the field and the Lily UI take turns: turning one on turns the other off, and back */}
        <Switch label="Field" checked={settings.field} onChange={(field) => setUiSetting(field ? { field, lilyUi: false } : { field })} />
        <Switch label="Lillies" checked={settings.lilyUi} onChange={(lilyUi) => setUiSetting({ lilyUi, field: !lilyUi })} />
        <Switch label="Dark" checked={dark} onChange={setDarkMode} />
    </>);
}
