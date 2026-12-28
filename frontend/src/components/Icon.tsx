interface IconProps {
  name: string;
  className?: string;
  ariaHidden?: boolean;
}

export function Icon({ name, className = '', ariaHidden = true }: IconProps) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      aria-hidden={ariaHidden ? 'true' : undefined}
    >
      {name}
    </span>
  );
}
