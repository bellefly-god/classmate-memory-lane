import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage } from "@/components/yearbook/legal";
import { SITE_URL } from "@/lib/sample-books";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    links: [{ rel: "canonical", href: `${SITE_URL}/privacy` }],
    meta: [
      { property: "og:url", content: `${SITE_URL}/privacy` },
      { title: "Privacy | OurYearbook" },
      {
        name: "description",
        content:
          "What OurYearbook stores, where it lives, who can see it, and how to get it removed.",
      },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalPage
      kicker="The fine print"
      title="Privacy"
      updated="1 November 2026"
      intro={
        <p>
          OurYearbook is a small, independent project — one person, not a company. This page says
          plainly what happens to what you write and upload. It is written to be read, not to
          protect anybody in court.
        </p>
      }
      sections={[
        {
          heading: "Who is responsible",
          body: (
            <>
              <p>
                OurYearbook is run by an individual. For anything on this page — a question, a
                correction, a deletion — write to{" "}
                <a href="mailto:hello@pagecleans.com">hello@pagecleans.com</a>. That address reaches
                the person who operates the site.
              </p>
            </>
          ),
        },
        {
          heading: "What is stored",
          body: (
            <>
              <ul className="space-y-2">
                <li>
                  <strong>Your account:</strong> email address, the display name you choose, a
                  password hash (PBKDF2-SHA256, 100,000 iterations, per-account salt — the password
                  itself is never stored), and the dates you signed up and last signed in.
                </li>
                <li>
                  <strong>Social sign-in:</strong> if you use Google or X, we store the provider
                  name, your provider ID, the email and name they share, and a profile picture URL
                  if provided. No access token is kept.
                </li>
                <li>
                  <strong>What you put in a book:</strong> class name, school, years, memories
                  (date, title, text), stories, comments, uploaded photos, letters you write and the
                  date each letter unlocks, and your notification preferences.
                </li>
                <li>
                  <strong>Technical records:</strong> one session cookie (below), the browser string
                  sent with a sign-in, and a rate-limit counter keyed by IP address that guards
                  password-reset requests (sign-up and sign-in are not throttled).
                </li>
              </ul>
            </>
          ),
        },
        {
          heading: "Where it lives",
          body: (
            <>
              <p>
                Everything runs on Cloudflare: the site on Workers, the records in D1, the photos
                and daily backups in R2. Cloudflare processes the data on our behalf and may store
                it in any region it operates. Nobody else receives it.
              </p>
              <p>
                Two exceptions worth naming. Typefaces are loaded from Google Fonts, which means
                your browser contacts Google when a page opens. And if email is switched on,
                messages are handed to Resend, which sees only the address and the message body.
              </p>
            </>
          ),
        },
        {
          heading: "Cookies",
          body: (
            <>
              <p>
                One cookie, <code className="text-foreground">oy_session</code>, set when you sign
                in. It is HttpOnly, Secure over HTTPS, SameSite=Lax, and lasts 30 days from your
                last visit, with a hard ceiling of 180 days. It holds a random token, nothing about
                you. Signing out deletes it.
              </p>
              <p>
                If you sign in with Google or X, a short-lived security cookie (10 minutes) is used
                to match the round-trip. It is deleted as soon as you return.
              </p>
              <p>
                There are no analytics cookies, no advertising cookies, no pixels, and no
                third-party trackers on any page.
              </p>
            </>
          ),
        },
        {
          heading: "Who can see your class book",
          body: (
            <>
              <p>
                Only the people who joined it. A real class book is not listed anywhere, is not
                indexed by search engines, and cannot be reached by guessing a URL: the server only
                returns books you are a member of. The two fictional sample books are deliberately
                public and readable by anyone; they contain made-up schools, classmates and stories.
              </p>
              <p>
                Photos are served from storage at long random addresses. That keeps them out of
                search results, but it also means anyone who is given the exact link can open the
                file. Treat a photo link as you would treat the photo.
              </p>
            </>
          ),
        },
        {
          heading: "How long it is kept",
          body: (
            <>
              <ul className="space-y-2">
                <li>Account and class content: until you ask for it to be deleted.</li>
                <li>Sessions: 30 idle days, at most 180 days, then removed.</li>
                <li>Password-reset links: one hour, and they stop working after one use.</li>
                <li>Rate-limit counters, including the IP key: cleared after two days.</li>
                <li>
                  Daily database backups: fourteen of them, then the oldest is deleted. Backups
                  leave out sessions and reset tokens.
                </li>
              </ul>
            </>
          ),
        },
        {
          heading: "Your choices",
          body: (
            <>
              <p>
                You can change your name and your notification settings yourself, and you can sign
                out of every device from Settings. For anything else — a copy of your data,
                corrections, deletion of your account and everything in it — write to{" "}
                <a href="mailto:hello@pagecleans.com">hello@pagecleans.com</a> from the address on
                the account. Requests are handled by hand within 30 days, and deletion removes the
                records and the uploaded files.
              </p>
              <p>
                If you are in a place with data-protection law, you also have the right to complain
                to your local authority. Nothing here takes that away.
              </p>
            </>
          ),
        },
        {
          heading: "Age",
          body: (
            <p>
              You need to be 16 or older to keep an account. Class books are written by adults
              looking back, and the site is not built for children.
            </p>
          ),
        },
        {
          heading: "Changes",
          body: (
            <p>
              If this page changes in a way that matters, the date at the top changes. The{" "}
              <Link to="/terms">terms</Link> sit next to this page and are read together with it.
            </p>
          ),
        },
      ]}
    />
  );
}
