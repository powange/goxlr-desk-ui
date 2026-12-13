// GoXLR Desk's own updates, as the daemon reports them (config.app_update, since 1.0.2)
import {store} from "@/store";
import {websocket} from "@/util/sockets";

export function getAppUpdate() {
    const config = store.getConfig();
    return (config === undefined || config === null) ? undefined : config.app_update;
}

export function getLatestRelease() {
    const update = getAppUpdate();
    return (update === undefined || update.latest === null) ? undefined : update.latest;
}

export function isUpdateBusy() {
    const update = getAppUpdate();
    if (update === undefined) return false;
    const state = update.state;
    return state === "Installing" || (state !== null && typeof state === "object" && state.Downloading !== undefined);
}

// A newer version this install can update to by itself (Windows)
export function canInstallUpdate() {
    const update = getAppUpdate();
    const latest = getLatestRelease();
    return update !== undefined && update.supported && latest !== undefined && latest.newer && !isUpdateBusy();
}

// 'downloading' (with progress), 'installing' or undefined
export function getUpdateProgress() {
    const update = getAppUpdate();
    if (update === undefined) return undefined;
    if (update.state === "Installing") return {step: "installing"};
    if (update.state !== null && typeof update.state === "object" && update.state.Downloading !== undefined) {
        return {step: "downloading", progress: update.state.Downloading};
    }
    return undefined;
}

export function getUpdateError() {
    const update = getAppUpdate();
    if (update !== undefined && update.state !== null && typeof update.state === "object" && update.state.Failed !== undefined) {
        return update.state.Failed;
    }
    return undefined;
}

export function installUpdate() {
    return websocket.send_daemon_command("InstallAppUpdate");
}

export function checkForUpdate() {
    return websocket.send_daemon_command("CheckAppUpdate");
}
