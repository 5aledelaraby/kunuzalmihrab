/** Words shown on a button for a moment («copied»), with the button's own words kept aside. */
const showing = new WeakMap<Node, { own: string | null; timer: number }>();

/** Shows a short word on a button, then the button's own words again, however often it is pressed. */
export function flash(node: Node, text: string, ms = 1600): void {
  const already = showing.get(node);
  if (already) window.clearTimeout(already.timer);
  const own = already ? already.own : node.textContent;
  node.textContent = text;
  const timer = window.setTimeout(() => {
    node.textContent = own;
    showing.delete(node);
  }, ms);
  showing.set(node, { own, timer });
}
