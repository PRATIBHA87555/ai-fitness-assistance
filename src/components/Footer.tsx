import Link from "next/link";

export default function Footer() {
  return (
    <footer className="fs-footer">
      <div className="wrap">
        <div className="fs-footer-grid">
          <div className="fs-footer-brand">
            <Link className="logo" href="/">
              Fit<b>Saathi</b>
            </Link>
            <p className="fs-footer-desc">
              Structured workouts, Indian macro coaching, and injury-safe recovery guidance built around your health profile.
            </p>
            <div className="fs-footer-badges">
              <span>Razorpay Secured</span>
              <span>Supabase Cloud Sync</span>
            </div>
          </div>

          <div className="fs-footer-col">
            <h4>Training</h4>
            <Link href="/plan">Workout &amp; Meal Plan</Link>
            <Link href="/scanner">AI Meal Scanner</Link>
            <Link href="/demos">Exercise Videos</Link>
            <Link href="/calculator">TDEE &amp; BMI Calculator</Link>
          </div>

          <div className="fs-footer-col">
            <h4>Care &amp; Account</h4>
            <Link href="/progress">Progress &amp; Hydration</Link>
            <Link href="/nutrition">Indian Nutrition</Link>
            <Link href="/experts">Nearby Specialists</Link>
            <Link href="/profile">My Profile</Link>
            <Link href="/pricing">Pricing &amp; Pro</Link>
          </div>

          <div className="fs-footer-safety">
            <h4>Safety Advisory</h4>
            <p>
              FitSaathi provides structured fitness guidance, not medical diagnosis. Consult a physician before starting if you
              have cardiovascular conditions, pregnancy, diabetes complications, or recent surgery.
            </p>
          </div>
        </div>

        <div className="fs-footer-bottom">
          <span>&copy; {new Date().getFullYear()} FitSaathi · Personalized Indian Fitness &amp; Nutrition</span>
          <span>English · Hindi · Hinglish</span>
        </div>
      </div>
    </footer>
  );
}
