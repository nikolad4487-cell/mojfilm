import { test } from "node:test";
import assert from "node:assert/strict";
import {
  emptySocialLinks,
  parseSocialLinks,
  profileUrl,
} from "../lib/social-links.ts";

test("Društvene mreže prihvaćaju prazne i valjane poveznice", () => {
  assert.deepEqual(parseSocialLinks(emptySocialLinks), emptySocialLinks);
  assert.deepEqual(
    parseSocialLinks({
      facebook: "  facebook.com/mojfilm  ",
      instagram: "https://www.instagram.com/mojfilm/",
      tiktok: "https://www.tiktok.com/@mojfilm",
    }),
    {
      facebook: "https://facebook.com/mojfilm",
      instagram: "https://www.instagram.com/mojfilm/",
      tiktok: "https://www.tiktok.com/@mojfilm",
    },
  );
  assert.equal(
    profileUrl("facebook", "https://www.facebook.com/profile.php?id=42"),
    "https://www.facebook.com/profile.php?id=42",
  );
});
test("Društvene mreže odbijaju neispravne i podmetnute adrese", () => {
  for (const url of [
    "javascript:alert(1)",
    "http://www.facebook.com/mojfilm",
    "https://facebook.com.evil.example/mojfilm",
    "https://evil.example/?next=facebook.com",
    "https://evil@facebook.com/mojfilm",
    "https://facebook.com:444/mojfilm",
    "https://facebook.com/",
    "https://facebook.com/l.php?u=https://example.com",
    "https://facebook.com/ime profila",
  ])
    assert.equal(profileUrl("facebook", url), null, url);
  assert.equal(
    profileUrl("instagram", "https://www.tiktok.com/@mojfilm"),
    null,
  );
  assert.equal(
    parseSocialLinks({ facebook: "", instagram: null, tiktok: "" }),
    null,
  );
  assert.equal(parseSocialLinks({}), null);
  assert.equal(parseSocialLinks([]), null);
});
