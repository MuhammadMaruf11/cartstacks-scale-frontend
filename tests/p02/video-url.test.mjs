// Run with: npx tsx --test tests/p02/video-url.test.mjs   (PHASE 02 — YouTube URL handling, storefront/admin mirror of the backend util)
import test from "node:test";
import assert from "node:assert/strict";
import {
  checkVideoInput, parseProductVideo, extractYoutubeId, isYoutubeHost, youtubeVideo, MAX_VIDEO_URL_LENGTH,
} from "../../src/lib/productVideo.ts";
import { buildGalleryItems } from "../../src/lib/productMedia.ts";

const ID = "dQw4w9WgXcQ";

test("accepts every supported YouTube link shape and extracts the same id", () => {
  for (const u of [
    `https://www.youtube.com/watch?v=${ID}`, `https://youtube.com/watch?v=${ID}&t=42s&list=PLx`, `http://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}`, `https://youtu.be/${ID}`, `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/embed/${ID}`, `https://www.youtube-nocookie.com/embed/${ID}`, `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/live/${ID}?feature=share`, `  https://www.youtube.com/watch?v=${ID}  `, `https://WWW.YOUTUBE.COM/watch?v=${ID}`,
  ]) {
    assert.equal(extractYoutubeId(u), ID, u);
    assert.equal(checkVideoInput(u).state, "youtube", u);
  }
});

test("rejects look-alike hosts, wrong ids, credentials, ports and non-http schemes", () => {
  for (const u of [
    "https://www.youtube.com/watch?v=short", "https://www.youtube.com/watch?v=dQw4w9WgXcQtoolong", "https://www.youtube.com/watch",
    "https://www.youtube.com/playlist?list=PLabcdefghijk", "https://www.youtube.com/@channel", "https://youtu.be/", "https://youtu.be/abc",
    "https://notyoutube.com/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ",
    "https://evil.com/?u=https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://www.youtube.com@evil.com/watch?v=dQw4w9WgXcQ",
    "https://user:pw@www.youtube.com/watch?v=dQw4w9WgXcQ", "https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ",
    "javascript:alert(1)", "data:text/html,<iframe src=x>", "ftp://www.youtube.com/watch?v=dQw4w9WgXcQ", "//www.youtube.com/watch?v=dQw4w9WgXcQ", "not a url",
  ]) {
    assert.equal(extractYoutubeId(u), null, u);
  }
});

test("a YouTube-host link without a valid video is INVALID in admin input and NOT shown as a dead link on the storefront", () => {
  const bad = "https://www.youtube.com/watch?v=abc";
  const c = checkVideoInput(bad);
  assert.equal(c.state, "invalid");
  assert.match(c.message, /YouTube/);
  assert.equal(parseProductVideo(bad), null);
  assert.equal(isYoutubeHost(bad), true);
  assert.equal(checkVideoInput("https://www.youtube.com/@channel").state, "invalid");
});

test("blank values clear the video; other http(s) links and files are classified correctly", () => {
  for (const v of ["", "   ", undefined, null]) { assert.equal(checkVideoInput(v).state, "empty"); assert.equal(parseProductVideo(v), null); }
  assert.equal(checkVideoInput("https://vimeo.com/123").state, "link");
  assert.equal(checkVideoInput("https://cdn.example.com/a.MP4").state, "file");
  assert.equal(checkVideoInput("https://res.cloudinary.com/x/video/upload/v1/clip").state, "file");
  assert.equal(parseProductVideo("https://vimeo.com/123").kind, "link");
});

test("unsafe or oversized input is invalid", () => {
  for (const v of ["javascript:alert(1)", "file:///etc/passwd", "https://u:p@example.com/a.mp4", "not a url", `https://example.com/${"a".repeat(MAX_VIDEO_URL_LENGTH + 5)}`]) {
    assert.equal(checkVideoInput(v).state, "invalid", v.slice(0, 40));
    assert.equal(parseProductVideo(v), null);
  }
});

test("embed / thumbnail / watch URLs are built from the id on fixed hosts — nothing from the pasted URL is reflected", () => {
  const v = parseProductVideo(`https://www.youtube.com/watch?v=${ID}&autoplay=1&"onload="alert(1)#x`);
  assert.deepEqual(v, youtubeVideo(ID));
  assert.equal(v.embedUrl.startsWith(`https://www.youtube-nocookie.com/embed/${ID}?`), true);
  assert.equal(v.thumbnail, `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
  assert.equal(v.watchUrl, `https://www.youtube.com/watch?v=${ID}`);
  assert.ok(!/onload|alert/.test(JSON.stringify(v)));
});

test("a product with an invalid YouTube link still builds its image gallery (the bad video is simply not added)", () => {
  const imgs = ["https://res.cloudinary.com/x/image/upload/a.jpg"];
  const bad = buildGalleryItems(imgs, "https://www.youtube.com/watch?v=abc");
  assert.equal(bad.length, 1);
  assert.equal(bad[0].type, "image");
  const good = buildGalleryItems(imgs, `https://youtu.be/${ID}`);
  assert.equal(good[0].type, "video");
  assert.equal(good[0].video.kind, "youtube");
  assert.equal(good.length, 2);
});
