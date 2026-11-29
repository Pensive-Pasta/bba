import assert from "node:assert/strict";
import test from "node:test";
import { youtubeVideoId } from "../lib/youtube.ts";
import { isRenderable } from "../lib/contentBlocks.ts";
import { projectIntroduction } from "../lib/projectIntroduction.ts";
import { getProjectBySlugQuery, getInsightBySlugQuery } from "../lib/queries.ts";

const id = "7RHrlLThTTo";
test("watch and share links extract only a validated video ID", () => {
  for (const url of [
    `https://www.youtube.com/watch?v=${id}`, `https://youtube.com/watch?v=${id}&t=12&list=abc`,
    `https://m.youtube.com/watch?v=${id}`, `https://youtu.be/${id}?si=abc`, ` https://youtu.be/${id}/ `,
  ]) assert.equal(youtubeVideoId(url), id);
  for (const value of [undefined, null, {}, "", "bad", `javascript:${id}`, `https://youtube.com.evil.test/watch?v=${id}`,
    `https://example.com@youtube.com/watch?v=${id}`, `https://youtu.be:444/${id}`, `https://youtu.be/${id}/extra`,
    "https://youtube.com/watch?v=short", `https://youtube.com/playlist?list=${id}`, "https://youtube.com/watch?v=7RHrlLThTT%3C",
  ]) assert.equal(youtubeVideoId(value), null, String(value));
});

test("both detail queries project video fields in their existing ordered block arrays", () => {
  for (const query of [getProjectBySlugQuery, getInsightBySlugQuery]) {
    assert.match(query, /coalesce\(contentBlocks, \[\]\)\[\]/);
    assert.match(query, /_type == "youtubeVideoBlock" => \{ url, caption \}/);
  }
});

test("videos preserve order, captions and introduction boundaries while invalid blocks disappear", () => {
  const before = { _type: "textBlock", content: [{ _type: "block", children: [{ _type: "span", text: "Introduction", marks: [] }] }] };
  const video = { _type: "youtubeVideoBlock", _key: "first", url: `https://youtu.be/${id}`, caption: "Project tour" };
  const second = { ...video, _key: "second" };
  const after = { ...before, _key: "later" };
  const bad = { ...video, url: "invalid" };
  const blocks = [before, video, after, bad, second];
  assert.equal(isRenderable(video), true);
  assert.equal(isRenderable(bad), false);
  assert.equal(isRenderable({ _type: "youtubeVideoBlock" }), false);
  const result = projectIntroduction(blocks);
  assert.deepEqual(result.introduction, [before]);
  assert.deepEqual(result.body, [video, after, second]);
  assert.equal(result.startIndex, 1);
  assert.deepEqual(blocks.filter(isRenderable), [before, video, after, second]);
});
