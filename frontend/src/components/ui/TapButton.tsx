import type { ButtonHTMLAttributes, PointerEvent } from 'react';

/**
 * A button that acts when the finger lifts. Right after a quick drag, mobile
 * browsers use the next tap to stop the "fling" and send no click, which would
 * make "Place wall" need two taps.
 */
export function TapButton({ onTap, ...props }: {
  onTap: () => void;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const up = (event: PointerEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    // Sliding off the button before lifting cancels, as with a normal click.
    const inside =
      event.clientX >= box.left && event.clientX <= box.right &&
      event.clientY >= box.top && event.clientY <= box.bottom;
    if (inside && event.button === 0 && !event.currentTarget.disabled) onTap();
  };
  return (
    <button
      type="button"
      {...props}
      onPointerUp={up}
      // Keyboard and screen reader activation; pointers are handled above.
      onClick={(event) => event.detail === 0 && onTap()}
    />
  );
}
