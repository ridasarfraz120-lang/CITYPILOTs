// CityPilot logo, served from /public so it also works as a plain <img> everywhere.
export default function Logo({ size = 28, title = "CityPilot" }: { size?: number; title?: string }) {
  return <img src="/logo.svg" width={size} height={size} alt={title} style={{ display: "block", borderRadius: Math.round(size * 0.22) }} />;
}
