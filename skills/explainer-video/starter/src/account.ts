// The account the reels are posted on: drawn on end cards (ProfileCard / ChannelCard) when a reel uses one.
// Fill these in for your own channel. `avatar` is an image URL or data: URI ('' draws an initial instead).
export const ACCOUNT = {
	handle: 'your.channel',
	name: 'Your Channel · how it works',
	bio: 'The science hiding inside everyday things.',
	followers: '1,024',
	following: '120',
	/** posts on the profile before the reels; a reel can add its own place in the posting order */
	postsBefore: 0,
	/** the YouTube channel, used by reels rendered with `--platform youtube` */
	youtube: {name: 'Your Channel', handle: '@yourchannel'},
	avatar: '',
};
