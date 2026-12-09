import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shell page">
      <div className="empty" style={{ maxWidth: 520, margin: "48px auto" }}>
        <b style={{ fontFamily: "var(--f-display)", fontSize: "1.6rem" }}>This page doesn&apos;t exist.</b>
        <span>The link may be old. Your plan and progress are safe.</span>
        <div className="cluster" style={{ justifyContent: "center" }}>
          <Link href="/today" className="btn">
            Go to today
          </Link>
          <Link href="/" className="btn btn-quiet">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
