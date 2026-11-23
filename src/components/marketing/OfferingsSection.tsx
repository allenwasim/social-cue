import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import clsx from 'clsx';
import { PHOTOS, type VenuePhoto } from '@/assets/photos';
import { CLIPS, type VenueClip } from '@/assets/videos';
import { SHELF_PATH } from '@/lib/seo';
import { AmbientVideo } from './AmbientVideo';
import { CardCarousel } from './CardCarousel';
import { Photo } from './Photo';
import { Reveal } from './Reveal';
import { Section, SectionHeading } from './Section';
import cta from './cta.module.css';
import motion from '@/styles/motion.module.css';
import stampEdge from '@/styles/stampEdge.module.css';
import styles from './OfferingsSection.module.css';

type OfferingMedia = { kind: 'photo'; photo: VenuePhoto } | { kind: 'video'; clip: VenueClip };

interface Offering {
  title: string;
  copy: string;
  media: OfferingMedia;
  /** The colour of the logo stamp this game wears. */
  tone: 'teal' | 'olive' | 'rust';
  action: { label: string } & ({ href: string } | { to: string });
}

const OFFERINGS: Offering[] = [
  {
    title: 'Board games',
    copy: 'Catan, chess, Flip 7 and plenty more. Staff will teach you.',
    media: { kind: 'photo', photo: PHOTOS.catanTable },
    tone: 'teal',
    action: { label: 'Browse the shelf', to: SHELF_PATH },
  },
  {
    title: 'Pool tables',
    copy: 'Full-size tables, straight cues and proper lighting.',
    media: { kind: 'video', clip: CLIPS.poolHall },
    tone: 'olive',
    action: { label: 'See what’s free', href: '#live' },
  },
  {
    title: 'Carrom',
    copy: 'Boards set up and ready — one right by the window.',
    media: { kind: 'photo', photo: PHOTOS.carromFriends },
    tone: 'rust',
    action: { label: 'Plan a visit', href: '#visit' },
  },
];

function OfferingAction({ action }: { action: Offering['action'] }) {
  const className = clsx(cta.button, cta.paper, cta.onColour);
  return 'to' in action ? (
    <Link className={className} to={action.to}>
      {action.label}
    </Link>
  ) : (
    <a className={className} href={action.href}>
      {action.label}
    </a>
  );
}

/** The games people come for, each a stamp pressed onto the page in turn. */
export function OfferingsSection() {
  return (
    <Section id="play" accent="rust" print>
      <SectionHeading
        sectionId="play"
        align="center"
        lede="Three ways to spend an evening — or one long night across all three."
      >
        Pick your <em>game!</em>
      </SectionHeading>
      <Reveal effect="press">
        <CardCarousel label="Ways to play" swipe="phones" className={styles.carousel}>
          {OFFERINGS.map((offering, order) => (
            <article
              key={offering.title}
              className={clsx(styles.cell, motion.pressItem)}
              style={{ '--press-order': order } as CSSProperties}
            >
              <div className={clsx(stampEdge.stamp, styles.card)}>
                <div className={styles.media}>
                  {offering.media.kind === 'video' ? (
                    <AmbientVideo clip={offering.media.clip} className={styles.mediaFill} />
                  ) : (
                    <Photo
                      photo={offering.media.photo}
                      className={styles.mediaFill}
                      sizes="(min-width: 960px) 380px, 80vw"
                    />
                  )}
                </div>
                <div className={clsx(styles.panel, styles[`tone-${offering.tone}`])}>
                  <h3 className={styles.title}>{offering.title}</h3>
                  <p className={styles.copy}>{offering.copy}</p>
                  <OfferingAction action={offering.action} />
                </div>
              </div>
            </article>
          ))}
        </CardCarousel>
      </Reveal>
    </Section>
  );
}
