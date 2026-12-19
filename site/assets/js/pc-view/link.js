/**
 * Linked state: viewers with the same `group` share one camera and one active
 * channel name, so two objects being compared turn and recolour together.
 * A viewer without a group gets a group of its own.
 */
import { DEFAULT_VIEW, clampView } from "./camera.js";

/**
 * Creates a store of groups. The page uses one; tests make their own.
 * @returns {{ join: Function, leave: Function, setView: Function, setChannel: Function, get: Function }}
 */
export function createGroupStore() {
  const groups = new Map();

  const groupOf = (name) => {
    if (!groups.has(name)) {
      groups.set(name, {
        view: { ...DEFAULT_VIEW },
        home: { ...DEFAULT_VIEW },
        channel: null,
        members: new Set(),
        touched: false,
        nudged: false,
      });
    }
    return groups.get(name);
  };
  const notify = (group, change, source) => {
    for (const member of group.members) member(change, source);
  };

  return {
    /**
     * Adds a listener to a group; it is called with ("view" | "channel", source) on every change.
     * @param {string} name - the group name.
     * @param {Function} listener - the member's callback.
     * @param {{ yaw?: number, tilt?: number }} [home] - the opening view; the group's first member sets it.
     * @returns {{ view: object, channel: string | null, touched: boolean }} the group's state now.
     */
    join(name, listener, home) {
      const fresh = !groups.has(name);
      const group = groupOf(name);
      if (fresh && home) group.view = group.home = clampView(home, DEFAULT_VIEW);
      group.members.add(listener);
      return this.get(name);
    },
    /** Removes a listener; an empty group is forgotten. */
    leave(name, listener) {
      const group = groups.get(name);
      group?.members.delete(listener);
      if (group && group.members.size === 0) groups.delete(name);
    },
    /**
     * Changes the shared camera of a group.
     * @param {string} name - the group name.
     * @param {object} view - the fields of { yaw, tilt, zoom } to change.
     * @param {*} [source] - who changed it, passed to listeners.
     * @param {boolean} [byVisitor] - true when a visitor moved it (stops the one-time hint).
     */
    setView(name, view, source, byVisitor = false) {
      const group = groupOf(name);
      group.view = clampView({ ...group.view, ...view }, group.view);
      group.touched ||= byVisitor;
      notify(group, "view", source);
    },
    /** Changes the active channel name of a group. */
    setChannel(name, channel, source) {
      const group = groupOf(name);
      if (group.channel === channel) return;
      group.channel = channel;
      notify(group, "channel", source);
    },
    /**
     * One small turn and back, once per group, to show that the objects turn. It stops as soon
     * as the visitor moves the camera. The caller checks prefers-reduced-motion first.
     * @param {string} name - the group name.
     */
    nudge(name) {
      const group = groupOf(name);
      if (group.nudged || group.touched) return;
      group.nudged = true;
      const [start, from] = [performance.now(), group.view.yaw];
      const step = (now) => {
        const t = Math.min(1, (now - start) / 1400);
        if (group.touched) return;
        this.setView(name, { yaw: from + 18 * Math.sin(Math.PI * t) });
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    /** @returns {{ view: object, home: object, channel: string | null, touched: boolean }} a copy of a group's state. */
    get(name) {
      const group = groupOf(name);
      return {
        view: { ...group.view },
        home: { ...group.home },
        channel: group.channel,
        touched: group.touched,
      };
    },
  };
}
