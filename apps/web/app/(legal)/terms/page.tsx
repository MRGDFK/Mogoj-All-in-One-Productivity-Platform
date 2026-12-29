import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@mogoj/shared";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms of Service · Mogoj" };

export default function TermsPage() {
  return (
    <>
      <h1>Terms of Service</h1>
      <p className="text-xs">Last updated: December 3, 2026</p>

      <p>By creating an account or using Mogoj, you agree to these terms.</p>

      <h2>Your account</h2>
      <p>
        You are responsible for keeping your sign-in details safe and for everything done through your account. Give
        accurate information when you sign up.
      </p>

      <h2>Your content</h2>
      <p>
        You own what you put in Mogoj. You give us permission to store, process and display it only so we can run the
        service for you. How we handle your data is described in our <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <h2>Acceptable use</h2>
      <ul>
        <li>Don&apos;t use Mogoj for anything illegal, or to store or share content you don&apos;t have the right to.</li>
        <li>Don&apos;t try to break, overload or get unauthorised access to the service or other people&apos;s accounts.</li>
        <li>Don&apos;t upload malware or use automated tools to scrape the service.</li>
      </ul>
      <p>We may suspend accounts that break these rules.</p>

      <h2>The service</h2>
      <p>
        Mogoj is provided &quot;as is&quot;, without warranties of any kind. We work to keep it available and your data
        safe, but we can&apos;t promise it will be uninterrupted or error-free, so keep your own copies of anything
        important. We may change or discontinue features, and will give reasonable notice before shutting the service
        down.
      </p>

      <h2>Liability</h2>
      <p>
        To the extent the law allows, Mogoj is not liable for indirect or consequential losses, or for loss of data,
        arising from your use of the service.
      </p>

      <h2>Ending your account</h2>
      <p>
        You can stop using Mogoj at any time and ask us to delete your account by emailing{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>Changes</h2>
      <p>If these terms change, we will update the date above. Continuing to use Mogoj means you accept the new terms.</p>

      <h2>Contact</h2>
      <p>
        Questions: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
    </>
  );
}
