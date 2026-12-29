import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@mogoj/shared";

export const metadata: Metadata = { title: "Privacy Policy · Mogoj" };

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="text-xs">Last updated: December 30, 2026</p>

      <p>
        Mogoj is a personal productivity app for organising projects, areas, resources and tasks. This page explains what
        data Mogoj keeps, why, and what you can do about it.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> your name, email address and, if you set a password, a one-way hash of it.</li>
        <li>
          <strong>Google Sign-In:</strong> if you sign in with Google, we receive your name, email address, profile
          picture and Google account ID. We only use these to create and identify your account. We do not ask for access
          to your Gmail, Drive, contacts or any other Google data.
        </li>
        <li>
          <strong>Your content:</strong> the projects, areas, tasks, notes, resources, tags, inbox items and files you
          create, plus your app preferences and an activity log of changes you make.
        </li>
        <li>
          <strong>Crash reports:</strong> when Mogoj hits an error, we receive the error, where in the app it happened, your
          app version, your browser or device type and your account ID. We remove the text you wrote and your email address.
        </li>
        <li><strong>Sign-in sessions:</strong> tokens that keep you signed in on your devices.</li>
      </ul>

      <h2>How we use it</h2>
      <p>
        Only to run Mogoj for you: to sign you in, store and sync your content across your devices, and keep the service
        secure. We do not sell your data, show ads, or share it with anyone for marketing.
      </p>

      <h2>Cookies</h2>
      <p>
        Mogoj sets only the cookies it needs to keep you signed in and to protect against cross-site request forgery. There
        are no advertising or analytics cookies.
      </p>

      <h2>Where it is stored</h2>
      <p>
        The app is hosted on Vercel and your data is stored in a PostgreSQL database run by our hosting providers. Files
        you upload are stored with Cloudflare R2. Account emails (confirming your
        address, resetting your password) are sent through Resend. Crash reports are processed by Sentry. These providers process data only on our behalf.
      </p>

      <h2>Keeping and deleting your data</h2>
      <p>
        We keep your data for as long as you have an account. You can delete your account and everything in it, including
        uploaded files, under Settings → Delete account on the web or in the phone app. To get a copy of your data, or if
        you can&apos;t sign in to delete it, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the address on your account. If you
        signed in with Google, you can also remove Mogoj&apos;s access at{" "}
        <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>.
      </p>

      <h2>Changes</h2>
      <p>If this policy changes, we will update the date above. Material changes will be announced in the app.</p>

      <h2>Contact</h2>
      <p>
        Questions: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
    </>
  );
}
