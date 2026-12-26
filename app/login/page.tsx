import type { Metadata } from "next";
import Image from "next/image";
import { Anek_Bangla, Hind_Siliguri } from "next/font/google";
import LoginForm from "./LoginForm";
import styles from "./login.module.css";

const headFont = Anek_Bangla({ subsets: ["bengali", "latin"], variable: "--font-head" });
const bodyFont = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "600"],
  variable: "--font-body",
});

export const metadata: Metadata = { title: "Sign in | prepGhor" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  // Better Auth adds ?error=... when Google sign-in fails.
  const { error } = await searchParams;

  return (
    <main className={`${styles.screen} ${headFont.variable} ${bodyFont.variable}`}>
      <div className={styles.page}>
        <section className={styles.panel}>
          <div className={styles.card}>
            <Image className={styles.logo} src="/logo/website/prepghor-logo.svg" alt="prepGhor" width={220} height={50} priority />
            <Image className={styles.mobileIcon} src="/logo/app/app-icon-transparent.svg" alt="prepGhor" width={110} height={110} priority />
            <h1>Welcome back</h1>
            <p className={styles.sub}>Sign in to continue your practice.</p>
            <LoginForm initialError={error ? "Google sign-in failed. Please try again." : ""} />
          </div>
        </section>

        <aside className={styles.side}>
          <p className={styles.tag} lang="bn">শিখি, অনুশীলন করি, এগিয়ে যাই</p>
          <h2 className={styles.headline}>
            Prepare smarter.<br />
            <span>Score higher.</span>
          </h2>
          <p className={styles.lead}>Practice questions, take mock tests and track your progress.</p>
          <div className={styles.art}>
            <Image src="/images/shelves.svg" alt="" width={240} height={300} />
            <Image src="/images/reader.svg" alt="" width={260} height={300} />
          </div>
        </aside>
      </div>
    </main>
  );
}
