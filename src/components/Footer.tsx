import Link from "next/link";
import { Wordmark } from "@/components/Brand";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="shell">
        <div className="footer-grid">
          <div className="stack" style={{ ["--gap" as any]: "14px" }}>
            <Link className="brand" href="/">
              <Wordmark />
            </Link>
            <p style={{ maxWidth: "36ch" }}>
              Workouts, Indian meals and a coach that speaks Hindi and English, planned around your body&apos;s limits.
            </p>
          </div>

          <div>
            <h4>Train</h4>
            <nav aria-label="Train">
              <Link href="/today">Today</Link>
              <Link href="/plan">Workout and meal plan</Link>
              <Link href="/demos">Exercise videos</Link>
              <Link href="/progress">Progress</Link>
            </nav>
          </div>

          <div>
            <h4>Eat and recover</h4>
            <nav aria-label="Eat and recover">
              <Link href="/scanner">Food photo scanner</Link>
              <Link href="/nutrition">Indian protein foods</Link>
              <Link href="/calculator">Calorie and BMI calculator</Link>
              <Link href="/experts">Doctors, physios and gyms</Link>
            </nav>
          </div>

          <div>
            <h4>Health note</h4>
            <p>
              FitSaathi gives fitness guidance, not a medical diagnosis. Check with a doctor before training if you have a heart
              condition, are pregnant, have diabetes complications or had recent surgery. In an emergency call 112.
            </p>
          </div>
        </div>

        <div className="footer-base">
          <span>&copy; {new Date().getFullYear()} FitSaathi</span>
          <span>
            <Link href="/pricing">Pricing</Link> &nbsp; <Link href="/profile">Account</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
