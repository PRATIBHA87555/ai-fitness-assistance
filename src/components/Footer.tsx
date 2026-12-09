import Link from "next/link";

export default function Footer() {
  return (
    <footer>
      <div className="wrap fcols">
        <div>
          <Link className="logo" href="/">
            Fit<b>Saathi</b>
          </Link>
          <p>Structured training, Indian nutrition, and safe recovery guidance.</p>
        </div>
        <div>
          <h4>Platform</h4>
          <Link href="/plan">Workout &amp; Meal Plan</Link>
          <Link href="/scanner">AI Meal Scanner</Link>
          <Link href="/progress">Progress &amp; Hydration</Link>
          <Link href="/nutrition">Indian Nutrition</Link>
          <Link href="/calculator">TDEE &amp; BMI Calculator</Link>
          <Link href="/demos">Exercise Videos</Link>
          <Link href="/experts">Nearby Specialists</Link>
          <Link href="/profile">My Profile</Link>
          <Link href="/pricing">Pricing &amp; Pro</Link>
        </div>
        <div>
          <h4>Safety</h4>
          <p>
            FitSaathi provides structured fitness guidance, not medical diagnosis. Consult a physician before starting if you
            have cardiovascular conditions, pregnancy, or recent surgery.
          </p>
        </div>
      </div>
    </footer>
  );
}
