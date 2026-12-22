import { forwardRef } from "react";

/**
 * Two buttons: the one thing to do on a screen (filled accent) and the rest (quiet tone). Rounded rectangles, sentence
 * case, big enough for a child's finger.
 */
type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: "main" | "quiet"; size?: "lg" | "md" };

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { kind = "main", size = "lg", className = "", type = "button", ...rest },
  ref,
) {
  const look =
    kind === "main" ? "bg-accent text-accent-ink" : "bg-tone text-ink";
  const height = size === "lg" ? "min-h-14 text-lg" : "min-h-11 text-base";
  return (
    <button
      ref={ref}
      type={type}
      className={`press inline-flex items-center justify-center gap-2 rounded-2xl px-5 font-bold disabled:opacity-50 ${look} ${height} ${className}`}
      {...rest}
    />
  );
});
