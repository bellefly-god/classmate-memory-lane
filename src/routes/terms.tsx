import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage } from "@/components/yearbook/legal";
import { SITE_URL } from "@/lib/sample-books";

export const Route = createFileRoute("/terms")({
  head: () => ({
    links: [{ rel: "canonical", href: `${SITE_URL}/terms` }],
    meta: [
      { property: "og:url", content: `${SITE_URL}/terms` },
      { title: "Terms | OurYearbook" },
      {
        name: "description",
        content: "The short, plain-language rules for using OurYearbook with your class.",
      },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalPage
      kicker="The fine print"
      title="Terms"
      updated="1 November 2026"
      intro={
        <p>
          These are the rules for using OurYearbook. They are short on purpose. If something here is
          unclear, ask before you post — not after.
        </p>
      }
      sections={[
        {
          heading: "The agreement",
          body: (
            <p>
              By creating an account or using the site you accept these terms and the{" "}
              <Link to="/privacy">privacy note</Link>. If you do not accept them, do not use the
              site.
            </p>
          ),
        },
        {
          heading: "Who can use it",
          body: (
            <>
              <ul className="space-y-2">
                <li>You must be 16 or older.</li>
                <li>
                  One account per person, with an email address you actually control. Accounts are
                  not transferable.
                </li>
                <li>
                  Keep your password to yourself. Anything done through your session counts as done
                  by you.
                </li>
              </ul>
            </>
          ),
        },
        {
          heading: "Your class book",
          body: (
            <>
              <p>
                A class book is private to its members. Whoever creates one becomes its owner and
                controls the invite link: they can replace it, which kills every copy of the old
                link, or switch it off entirely. Joining is only possible with a live link — there
                is no directory to browse.
              </p>
              <p>
                The sample books linked from this site — Lakeside International School and
                Kingsbridge International Academy — are fictional. They are not anybody's real
                class, they are readable by anyone, and they cannot be edited.
              </p>
            </>
          ),
        },
        {
          heading: "What you post",
          body: (
            <>
              <p>
                What you write and upload stays yours. By posting it in a class book you allow us to
                store it and show it to that book's members — nothing more. We do not publish it,
                sell it, or use it to train anything.
              </p>
              <p>
                Only post photos you have the right to post. If a photo shows other people, get
                their agreement first; a class book is still a public place in the sense that
                everyone in the class can see it.
              </p>
            </>
          ),
        },
        {
          heading: "What is not allowed",
          body: (
            <>
              <ul className="space-y-2">
                <li>Harassment, threats, or publishing someone's private information.</li>
                <li>Impersonating a classmate, or creating an account for someone else.</li>
                <li>Content that is illegal where you or the people in the photo live.</li>
                <li>
                  Trying to reach a book you were not invited to, probing the API, scraping, or
                  otherwise working around the access rules.
                </li>
                <li>Spam, bulk sign-ups, or using the site to advertise.</li>
              </ul>
            </>
          ),
        },
        {
          heading: "Reporting and moderation",
          body: (
            <>
              <p>
                Every memory, story and comment can be reported. Three separate reports hide an item
                automatically while it waits for a person to look at it. We may also remove content
                or close an account that breaks these terms, and we will say why when we do.
              </p>
              <p>
                Moderation is done by one person, so it is not instant. Reports about threats or
                someone's safety are looked at first.
              </p>
            </>
          ),
        },
        {
          heading: "Letters to the future",
          body: (
            <>
              <p>
                A letter is sealed until the date you choose. You can edit or revoke it before it
                opens; after that it is delivered and stays in the recipient's book.
              </p>
              <p>
                Reminders and delivery notices depend on email, which may not be switched on. A
                letter is never lost because a reminder failed — it is waiting in the book either
                way.
              </p>
            </>
          ),
        },
        {
          heading: "Availability",
          body: (
            <>
              <p>
                This is a small project run by one person. It is offered as it is, without an uptime
                promise, and features may change. If the site is ever going to shut down, there will
                be notice on the site and a way to ask for a copy of your content first.
              </p>
              <p>
                Keep your own copy of anything you would be sad to lose. A yearbook is exactly the
                kind of thing people regret losing.
              </p>
            </>
          ),
        },
        {
          heading: "Liability",
          body: (
            <p>
              We are responsible for running the site with reasonable care, not for what members
              post in their own books. To the extent the law allows, we are not liable for indirect
              losses or lost content. Nothing in these terms limits rights you have under the
              consumer law of your own country, or liability that cannot be excluded.
            </p>
          ),
        },
        {
          heading: "Ending it",
          body: (
            <p>
              You can stop using the site at any time and ask for your account and content to be
              deleted by writing to <a href="mailto:hello@pagecleans.com">hello@pagecleans.com</a>.
              We can suspend or close an account that breaks these terms. Content you posted in a
              shared book may remain visible to that class after your account is closed, unless you
              ask for it to be removed as well.
            </p>
          ),
        },
        {
          heading: "Contact",
          body: (
            <p>
              Questions, complaints, or a takedown request:{" "}
              <a href="mailto:hello@pagecleans.com">hello@pagecleans.com</a>. Say which class book
              and which page, and include the link if you have it.
            </p>
          ),
        },
      ]}
    />
  );
}
