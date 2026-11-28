'use client';

import { Bell, Calendar, Share2, ChevronDown, Link2, MessageCircle, ThumbsUp, Eye, X, MessageSquare } from 'lucide-react';
import { useState, useEffect, Fragment } from 'react';
import { episodes } from '../stories/episodes';

const REACTION_TYPES = [
  { key: 'like', label: 'Like', icon: 'thumbsup' },
  { key: 'laugh', label: 'Laughing', icon: '😂' },
  { key: 'surprise', label: 'Surprised', icon: '😮' },
  { key: 'nervous', label: 'Nervous', icon: '😰' },
];

function formatItalics(text) {
  // splitting on a capture group puts the *wrapped* text at the odd indexes
  return text
    .split(/\*([^*]+)\*/)
    .map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part));
}

function EpisodeImage({ image }) {
  return (
    <img
      src={image.src}
      alt={image.alt}
      width={1376}
      height={768}
      loading="lazy"
      className="w-full h-auto rounded-lg mb-4"
    />
  );
}

export default function Home() {
  const [expandedEpisode, setExpandedEpisode] = useState(1);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [reactions, setReactions] = useState({});
  const [reactedKeys, setReactedKeys] = useState([]);
  const [viewCount, setViewCount] = useState(null);
  const [readEpisodes, setReadEpisodes] = useState(new Set([1]));
  const [showSubscribeNudge, setShowSubscribeNudge] = useState(false);
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const [emailUnlocked, setEmailUnlocked] = useState(false);
  const [openedThisVisit, setOpenedThisVisit] = useState(false);
  const [feedbackComments, setFeedbackComments] = useState([]);
  const [feedbackName, setFeedbackName] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const latestEpisode = episodes[episodes.length - 1];
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  useEffect(() => {
    fetch('/api/reactions')
      .then((res) => res.json())
      .then((data) => setReactions(data))
      .catch((err) => console.error('Failed to load reactions', err));

    const storedReacted = window.localStorage.getItem('episodeReactedKeys');
    if (storedReacted) {
      try {
        setReactedKeys(JSON.parse(storedReacted));
      } catch (err) {
        console.error('Failed to parse stored reacted keys', err);
      }
    }

    if (window.localStorage.getItem('subscribeNudgeDismissed')) {
      setNudgeDismissed(true);
    }

    if (window.localStorage.getItem('emailUnlocked')) {
      setEmailUnlocked(true);
    }

    try {
      const storedRead = JSON.parse(window.localStorage.getItem('readEpisodes'));
      if (Array.isArray(storedRead)) {
        setReadEpisodes((prev) => new Set([...prev, ...storedRead]));
      }
    } catch (err) {
      console.error('Failed to parse stored read episodes', err);
    }

    const alreadyCountedThisSession = window.sessionStorage.getItem('viewCounted');
    const viewRequest = alreadyCountedThisSession
      ? fetch('/api/views')
      : fetch('/api/views', { method: 'POST' });

    viewRequest
      .then((res) => res.json())
      .then((data) => {
        setViewCount(data.count);
        window.sessionStorage.setItem('viewCounted', 'true');
      })
      .catch((err) => console.error('Failed to load view count', err));

    fetch('/api/feedback')
      .then((res) => res.json())
      .then((data) => setFeedbackComments(data.comments || []))
      .catch((err) => console.error('Failed to load feedback', err));
  }, []);

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!feedbackMessage.trim() || feedbackSubmitting) return;

    setFeedbackSubmitting(true);
    setFeedbackError('');

    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: feedbackName, message: feedbackMessage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit feedback');

      setFeedbackComments((prev) => [data.comment, ...prev]);
      setFeedbackMessage('');
      setFeedbackName('');
    } catch (err) {
      console.error('Failed to submit feedback', err);
      setFeedbackError('Something went wrong — please try again.');
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const isEpisodeLocked = (episodeNumber) =>
    !emailUnlocked && !readEpisodes.has(episodeNumber) && readEpisodes.size >= 3;

  const toggleEpisode = (episodeNumber) => {
    const isOpening = expandedEpisode !== episodeNumber;
    setExpandedEpisode(isOpening ? episodeNumber : null);

    if (isOpening && !isEpisodeLocked(episodeNumber)) {
      setOpenedThisVisit(true);
      setReadEpisodes((prev) => {
        if (prev.has(episodeNumber)) return prev;
        return new Set(prev).add(episodeNumber);
      });
    }
  };

  const openEpisode = (episodeNumber) => {
    if (expandedEpisode !== episodeNumber) toggleEpisode(episodeNumber);
    // wait for the previously open episode to collapse so the scroll lands correctly
    setTimeout(() => {
      document
        .getElementById(`episode-${episodeNumber}`)
        ?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const unlockAccess = (episodeNumber) => {
    setEmailUnlocked(true);
    window.localStorage.setItem('emailUnlocked', 'true');
    if (episodeNumber) {
      setReadEpisodes((prev) => new Set(prev).add(episodeNumber));
    }
  };

  const dismissSubscribeNudge = () => {
    setShowSubscribeNudge(false);
    setNudgeDismissed(true);
    window.localStorage.setItem('subscribeNudgeDismissed', 'true');
  };

  useEffect(() => {
    if (readEpisodes.size >= 2 && !nudgeDismissed) {
      setShowSubscribeNudge(true);
    }
  }, [readEpisodes, nudgeDismissed]);

  // the initial set holds only episode 1, so skipping it avoids overwriting saved history
  useEffect(() => {
    if (readEpisodes.size > 1) {
      window.localStorage.setItem('readEpisodes', JSON.stringify([...readEpisodes]));
    }
  }, [readEpisodes]);

  const handleReaction = async (episodeNumber, type) => {
    const reactionKey = `${episodeNumber}-${type}`;
    if (reactedKeys.includes(reactionKey)) return;

    setReactions((prev) => {
      const current = prev[episodeNumber] || {};
      return {
        ...prev,
        [episodeNumber]: {
          ...current,
          [type]: (current[type] || 0) + 1,
        },
      };
    });

    try {
      const res = await fetch('/api/reactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ episodeNumber, type }),
      });
      if (!res.ok) throw new Error('Failed to save reaction');

      setReactedKeys((prev) => {
        const updated = [...prev, reactionKey];
        window.localStorage.setItem('episodeReactedKeys', JSON.stringify(updated));
        return updated;
      });
    } catch (err) {
      console.error('Failed to save reaction', err);
      setReactions((prev) => {
        const current = prev[episodeNumber] || {};
        return {
          ...prev,
          [episodeNumber]: {
            ...current,
            [type]: Math.max((current[type] || 0) - 1, 0),
          },
        };
      });
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy link', err);
    }
    setShareMenuOpen(false);
  };

  const handleTextShare = () => {
    const message = `Check out The Story of Noelle & Wallace: ${shareUrl}`;
    window.location.href = `sms:?&body=${encodeURIComponent(message)}`;
    setShareMenuOpen(false);
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'The Story of Noelle & Wallace',
    description: 'A San Francisco Romance',
    url: 'https://mywebsoap.com',
    inLanguage: 'en-US',
    blogPost: episodes.map((episode) => ({
      '@type': 'BlogPosting',
      headline: `${episode.number}: ${episode.title}`,
      datePublished: new Date(episode.date).toISOString().slice(0, 10),
      url: `https://mywebsoap.com/#episode-${episode.number}`,
      articleSection: 'Fiction',
      author: { '@type': 'Person', name: 'Lucy Thompson' },
      description: episode.content.split('\n\n')[0].slice(0, 300),
    })),
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-rose-100 to-teal-100 p-6">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">The Story of Noelle & Wallace</h1>
          <p className="text-lg text-gray-600">A San Francisco Romance</p>
        </div>
      </div>

      {/* Episodes List with Dropdowns */}
      <div className="max-w-4xl mx-auto p-6">
        <div className="flex flex-col sm:flex-row justify-center gap-3 mb-6">
          <button
            onClick={() => openEpisode(episodes[0].number)}
            className="px-5 py-3 text-sm font-medium text-teal-700 bg-white border border-teal-600 rounded-md hover:bg-teal-50 transition"
          >
            Start from the beginning
          </button>
          <button
            onClick={() => openEpisode(latestEpisode.number)}
            className="px-5 py-3 text-sm font-medium text-white bg-teal-600 border border-teal-600 rounded-md hover:bg-teal-700 transition"
          >
            Read the latest
          </button>
        </div>

        <div className="space-y-4">
          {episodes.map((episode) => (
            <div
              key={episode.number}
              id={`episode-${episode.number}`}
              className="bg-white rounded-lg shadow-lg overflow-hidden"
            >
              {/* Episode Header - Clickable */}
              <button
                onClick={() => toggleEpisode(episode.number)}
                className="w-full p-6 flex items-center justify-between hover:bg-gray-50 transition"
                aria-expanded={expandedEpisode === episode.number}
              >
                <div className="text-left">
                  <h2 className="text-2xl font-semibold text-gray-800">
                    {episode.number}: {episode.title}
                  </h2>
                  <span className="text-sm text-gray-500 flex items-center mt-2">
                    <Calendar className="w-4 h-4 mr-2" />
                    {episode.date}
                  </span>
                </div>
                <ChevronDown
                  aria-hidden="true"
                  className={`w-6 h-6 text-gray-600 transition-transform ${
                    expandedEpisode === episode.number ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {/* Story Content - Dropdown (always in the DOM so search engines and AI crawlers can read every episode, only hidden visually when collapsed) */}
              <div
                className={`p-6 border-t border-gray-200 bg-gray-50 ${
                  expandedEpisode === episode.number ? '' : 'hidden'
                }`}
              >
                {isEpisodeLocked(episode.number) ? (
                  <div className="text-center py-4">
                    <Bell className="w-8 h-8 mx-auto mb-3 text-teal-600" />
                    <h4 className="font-semibold text-gray-800 mb-1">You've read 3 episodes — nice.</h4>
                    <p className="text-sm text-gray-600 mb-4">
                      Enter your email to unlock this episode and keep reading.
                    </p>
                    <form
                      action="https://buttondown.com/api/emails/embed-subscribe/lucyethomp"
                      method="post"
                      target="popupwindow"
                      onSubmit={() => {
                        window.open(
                          'https://buttondown.com/api/emails/embed-subscribe/lucyethomp',
                          'popupwindow',
                          'scrollbars=yes,width=800,height=600'
                        );
                        unlockAccess(episode.number);
                      }}
                      className="embeddable-buttondown-form flex flex-col gap-2 max-w-sm mx-auto"
                    >
                      <label htmlFor={`bd-email-gate-${episode.number}`} className="sr-only">
                        Enter your email
                      </label>
                      <input
                        type="email"
                        name="email"
                        id={`bd-email-gate-${episode.number}`}
                        required
                        placeholder="you@example.com"
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <input
                        type="submit"
                        value="Unlock & Keep Reading"
                        className="w-full py-2 text-sm font-medium text-white bg-teal-600 rounded-md hover:bg-teal-700 transition cursor-pointer"
                      />
                      <p className="text-xs text-gray-400 text-center mt-1">
                        <a
                          href="https://buttondown.com/refer/lucyethomp"
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline"
                        >
                          Powered by Buttondown.
                        </a>
                      </p>
                    </form>
                  </div>
                ) : (
                  <>
                    {episode.image && !episode.image.after && (
                      <EpisodeImage image={episode.image} />
                    )}

                    {episode.content.split('\n\n').map((paragraph, index) => (
                      <Fragment key={index}>
                        <p className="mb-4 text-gray-700 leading-relaxed">
                          {formatItalics(paragraph)}
                        </p>
                        {episode.image?.after && paragraph.startsWith(episode.image.after) && (
                          <EpisodeImage image={episode.image} />
                        )}
                      </Fragment>
                    ))}

                    <div className="flex flex-wrap items-center gap-3 pt-4 mt-2 border-t border-gray-200">
                      {REACTION_TYPES.map(({ key, label, icon }) => {
                        const hasReacted = reactedKeys.includes(`${episode.number}-${key}`);
                        return (
                          <button
                            key={key}
                            onClick={() => handleReaction(episode.number, key)}
                            disabled={hasReacted}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition text-sm ${
                              hasReacted
                                ? 'bg-teal-50 border-teal-300 text-teal-700 cursor-not-allowed'
                                : 'bg-white border-gray-200 text-gray-700 hover:border-teal-300 hover:bg-teal-50'
                            }`}
                            aria-label={label}
                            aria-pressed={hasReacted}
                          >
                            {icon === 'thumbsup' ? (
                              <ThumbsUp className={`w-4 h-4 ${hasReacted ? 'text-teal-700' : 'text-teal-600'}`} />
                            ) : (
                              <span className="text-base leading-none">{icon}</span>
                            )}
                            <span className={hasReacted ? 'text-teal-700' : 'text-gray-500'}>
                              {reactions[episode.number]?.[key] || 0}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Next Episode Teaser */}
        <div className="mt-8 bg-white p-6 rounded-lg shadow-lg">
          <h3 className="text-lg font-semibold text-gray-800 mb-2">Coming Soon</h3>
          <p className="text-gray-600">A chance meeting, an easy laugh — but is there more to Wallace than Noelle realizes? Find out in the next episode...</p>
          
          <div className="mt-6 flex items-center justify-between">
            <div className="relative">
              <button
                onClick={() => setSubscribeOpen(!subscribeOpen)}
                className="flex items-center text-teal-600 hover:text-teal-700"
              >
                <Bell className="w-5 h-5 mr-2" />
                Get Episode Updates
              </button>

              {subscribeOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setSubscribeOpen(false)}
                  />
                  <div className="absolute left-0 bottom-full mb-2 w-72 bg-white rounded-lg shadow-xl border border-gray-200 p-4 z-20">
                    <p className="text-sm text-gray-600 mb-3">
                      Get each new episode delivered to your inbox.
                    </p>
                    <form
                      action="https://buttondown.com/api/emails/embed-subscribe/lucyethomp"
                      method="post"
                      target="popupwindow"
                      onSubmit={() => {
                        window.open(
                          'https://buttondown.com/api/emails/embed-subscribe/lucyethomp',
                          'popupwindow',
                          'scrollbars=yes,width=800,height=600'
                        );
                        unlockAccess();
                      }}
                      className="embeddable-buttondown-form flex flex-col gap-2"
                    >
                      <label htmlFor="bd-email" className="sr-only">
                        Enter your email
                      </label>
                      <input
                        type="email"
                        name="email"
                        id="bd-email"
                        required
                        placeholder="you@example.com"
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <input
                        type="submit"
                        value="Subscribe"
                        className="w-full py-2 text-sm font-medium text-white bg-teal-600 rounded-md hover:bg-teal-700 transition cursor-pointer"
                      />
                      <p className="text-xs text-gray-400 text-center mt-1">
                        <a
                          href="https://buttondown.com/refer/lucyethomp"
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline"
                        >
                          Powered by Buttondown.
                        </a>
                      </p>
                    </form>
                  </div>
                </>
              )}
            </div>
            <div className="relative">
              <button
                onClick={() => setShareMenuOpen(!shareMenuOpen)}
                className="flex items-center text-gray-600 hover:text-gray-700"
              >
                <Share2 className="w-5 h-5 mr-2" />
                Share Story
              </button>

              {shareMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setShareMenuOpen(false)}
                  />
                  <div className="absolute right-0 bottom-full mb-2 w-48 bg-white rounded-lg shadow-xl border border-gray-200 overflow-hidden z-20">
                    <button
                      onClick={handleCopyLink}
                      className="w-full flex items-center px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition"
                    >
                      <Link2 className="w-4 h-4 mr-3" />
                      {copied ? 'Link copied!' : 'Copy link'}
                    </button>
                    <button
                      onClick={handleTextShare}
                      className="w-full flex items-center px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition border-t border-gray-100"
                    >
                      <MessageCircle className="w-4 h-4 mr-3" />
                      Text to someone
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Story Information */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-lg shadow-lg">
            <h3 className="text-xl font-semibold text-gray-800 mb-4">About the Story</h3>
            <p className="text-gray-600">
              Follow the evolving relationship between Noelle Thompson, a brilliant tech executive,
              and Wallace Brown, a quantum physicist, as their paths cross in foggy San Francisco.
            </p>
            {viewCount !== null && (
              <p className="mt-4 flex items-center text-xs text-gray-400">
                <Eye className="w-3 h-3 mr-1" />
                {viewCount.toLocaleString()} views
              </p>
            )}
          </div>
          
          <div className="bg-white p-6 rounded-lg shadow-lg">
            <h3 className="text-xl font-semibold text-gray-800 mb-4">Meet the Characters</h3>
            <div className="space-y-6">
              <div className="flex flex-col items-center">
                <div className="w-40 h-56 mb-3 rounded-lg overflow-hidden shadow-md border border-gray-200">
                  <img 
                    src="/noelle.png" 
                    alt="Noelle Thompson" 
                    className="w-full h-full object-cover"
                  />
                </div>
                <h4 className="font-medium text-gray-800">Noelle Thompson</h4>
                <p className="text-sm text-gray-600 text-center">An immaculately put-together tech executive with a brilliant mind, unshakeable integrity, and a goldendoodle named Charlie</p>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-40 h-56 mb-3 rounded-lg overflow-hidden shadow-md border border-gray-200">
                  <img 
                    src="/wallace.png" 
                    alt="Wallace Brown" 
                    className="w-full h-full object-cover"
                  />
                </div>
                <h4 className="font-medium text-gray-800">Wallace Brown</h4>
                <p className="text-sm text-gray-600 text-center">A quantum physicist whose groundbreaking research is changing the world</p>
              </div>
            </div>
          </div>
        </div>

        {/* About the Authors */}
        <div className="mt-8 bg-white p-6 rounded-lg shadow-lg">
          <h3 className="text-xl font-semibold text-gray-800 mb-4">About the Authors</h3>
          <p className="text-gray-600">
            This is a passion project written by Lauren, a working mom who figured the world could use
            something fun to read, and her daughter Lucy — with a little help from Claude. Lauren is just
            as excited as you are to see how Noelle and Wallace's story unfolds!
          </p>
        </div>

        {/* Feedback Forum */}
        <div className="mt-8 bg-white p-6 rounded-lg shadow-lg">
          <div className="flex items-center mb-4">
            <MessageSquare className="w-5 h-5 mr-2 text-teal-600" />
            <h3 className="text-xl font-semibold text-gray-800">Feedback</h3>
          </div>
          <p className="text-sm text-gray-600 mb-4">
            Thoughts on the story so far? Leave a comment below — the author reads every one.
          </p>

          <form onSubmit={handleFeedbackSubmit} className="mb-6">
            <label htmlFor="feedback-name" className="sr-only">
              Name (optional)
            </label>
            <input
              type="text"
              id="feedback-name"
              value={feedbackName}
              onChange={(e) => setFeedbackName(e.target.value)}
              placeholder="Name (optional)"
              maxLength={60}
              className="w-full mb-2 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <label htmlFor="feedback-message" className="sr-only">
              Your feedback
            </label>
            <textarea
              id="feedback-message"
              value={feedbackMessage}
              onChange={(e) => setFeedbackMessage(e.target.value)}
              placeholder="Share your thoughts..."
              required
              rows={3}
              maxLength={1000}
              className="w-full mb-2 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            />
            {feedbackError && (
              <p className="text-sm text-rose-600 mb-2">{feedbackError}</p>
            )}
            <button
              type="submit"
              disabled={feedbackSubmitting || !feedbackMessage.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-md hover:bg-teal-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {feedbackSubmitting ? 'Posting...' : 'Post Comment'}
            </button>
          </form>

          <div className="space-y-4">
            {feedbackComments.length === 0 ? (
              <p className="text-sm text-gray-400 italic">No comments yet — be the first to share your thoughts.</p>
            ) : (
              feedbackComments.map((comment) => (
                <div key={comment.id} className="border-t border-gray-100 pt-4 first:border-t-0 first:pt-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-gray-800">{comment.name}</span>
                    <span className="text-xs text-gray-400">
                      {new Date(comment.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 whitespace-pre-wrap">{comment.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Subscribe Nudge - appears after a reader has opened 2 episodes */}
      {showSubscribeNudge &&
        openedThisVisit &&
        !emailUnlocked &&
        !(expandedEpisode !== null && isEpisodeLocked(expandedEpisode)) && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-80 bg-white rounded-lg shadow-2xl border border-gray-200 p-4 z-30">
          <button
            onClick={dismissSubscribeNudge}
            className="absolute top-2 right-2 text-gray-400 hover:text-gray-600"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center mb-2">
            <Bell className="w-5 h-5 mr-2 text-teal-600" />
            <h4 className="font-semibold text-gray-800">Hooked already?</h4>
          </div>
          <p className="text-sm text-gray-600 mb-3">
            You've read {readEpisodes.size} episodes so far. Want the next one delivered straight to your inbox?
          </p>
          <form
            action="https://buttondown.com/api/emails/embed-subscribe/lucyethomp"
            method="post"
            target="popupwindow"
            onSubmit={() => {
              window.open(
                'https://buttondown.com/api/emails/embed-subscribe/lucyethomp',
                'popupwindow',
                'scrollbars=yes,width=800,height=600'
              );
              unlockAccess();
              dismissSubscribeNudge();
            }}
            className="embeddable-buttondown-form flex flex-col gap-2"
          >
            <label htmlFor="bd-email-nudge" className="sr-only">
              Enter your email
            </label>
            <input
              type="email"
              name="email"
              id="bd-email-nudge"
              required
              placeholder="you@example.com"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <div className="flex gap-2">
              <input
                type="submit"
                value="Subscribe"
                className="flex-1 py-2 text-sm font-medium text-white bg-teal-600 rounded-md hover:bg-teal-700 transition cursor-pointer"
              />
              <button
                type="button"
                onClick={dismissSubscribeNudge}
                className="px-3 py-2 text-sm font-medium text-gray-500 hover:text-gray-700 transition"
              >
                No thanks
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}