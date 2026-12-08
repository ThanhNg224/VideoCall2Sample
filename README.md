# VideoCall2Sample

A browser-based Stringee Call2 demo with separate agent and customer pages for testing the two sides of a video call. The sample handles browser-side signaling and media; it is not a contact-center service and does not issue access tokens.

## Run locally

1. From the repository root, start a loopback-only server:

   ```sh
   python3 -m http.server 8000 --bind 127.0.0.1
   ```

2. Open the [agent](http://localhost:8000/test_agent.html) and [customer](http://localhost:8000/test_customer.html) pages. The runtime SDK loads from Stringee's CDN, so it needs network access even though the pages are served locally.
3. For an authorized call, enter a different short-lived sandbox token in each tab, then use the consenting peer's sandbox ID. Use isolated test audio and video. The pages clear the token input on login and the legacy PHP token endpoint is disabled.

## Validate without a call

```sh
node --test tests/login.test.cjs
```

These tests execute [the real demo script](call2_demo.js) with a fake SDK. They cover an empty token, an unavailable SDK, and explicit login with a synthetic token. They do not access the network, camera, or microphone and do not validate real calling.

## Code map and limits

- [`test_agent.html`](test_agent.html) and [`test_customer.html`](test_customer.html) are the two test interfaces; [`call2_demo.js`](call2_demo.js) connects them to Call2 events.
- [`php/token_pro.php`](php/token_pro.php) is retained only as a disabled endpoint.

Do not expose the local server publicly or paste production tokens or real customer data. If an older copy was deployed, retire the old issuer and revoke previously embedded credentials where applicable; current changes do not erase Git history.
