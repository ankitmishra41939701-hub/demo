import { expect, test, type Browser, type Page } from '@playwright/test';

const NAMES = ['Ankit', 'Bela', 'Chen', 'Dev'];

interface Player {
  page: Page;
  errors: string[];
}

async function openPlayer(browser: Browser, phone: boolean) {
  const context = await browser.newContext(
    phone
      ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
      : { viewport: { width: 1366, height: 860 } },
  );
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return { page, errors } satisfies Player;
}

/** Four separate browser contexts, one of them phone sized, join one room. */
async function seatFour(browser: Browser) {
  const players: Player[] = [];
  for (let i = 0; i < 4; i++) {
    players.push(await openPlayer(browser, i === 3));
  }
  const [host, ...guests] = players.map((p) => p.page) as [Page, Page, Page, Page];
  await host.goto('/');
  await host.getByLabel('Enter your name').fill(NAMES[0]!);
  await host.getByRole('button', { name: 'Create room' }).click();
  const code = await host.getByTestId('room-code').innerText();

  for (const [i, page] of guests.entries()) {
    await page.goto(`/?room=${code}`);
    await page.getByLabel('Enter your name').fill(NAMES[i + 1]!);
    await page.getByRole('button', { name: 'Join room' }).click();
    await expect(page.getByTestId('room-code')).toHaveText(code);
  }
  return { players, pages: [host, ...guests], code };
}

async function startMatch(pages: Page[]) {
  for (const page of pages) await page.getByRole('button', { name: "I'm ready" }).click();
  await pages[0]!.getByRole('button', { name: 'Start game' }).click();
  for (const page of pages) await expect(page.getByTestId('board')).toBeVisible();
}

async function move(pages: Page[], seat: number, from: [number, number], to: [number, number]) {
  const page = pages[seat]!;
  await expect(page.getByTestId('turn-indicator')).toHaveText('Your turn');
  await page.getByTestId(`cell-${from[0]}-${from[1]}`).click();
  await page.getByTestId(`target-${to[0]}-${to[1]}`).click();
  // Every client must show the same new position.
  for (const other of pages) {
    await expect(other.getByTestId(`pawn-${seat}`)).toHaveAttribute('data-position', to.join(','));
  }
}

test('four players play a full match, reconnect and rematch', async ({ browser }) => {
  const { players, pages, code } = await seatFour(browser);
  const [host, bela, chen, dev] = pages as [Page, Page, Page, Page];
  await expect(host.getByTestId('slot-3')).toContainText('Dev');
  await expect(host.getByRole('button', { name: 'Start game' })).toBeDisabled();
  await startMatch(pages);

  await move(pages, 0, [0, 5], [1, 5]);

  // Seat 1 drags a horizontal wall from the tray with the mouse.
  const tray = (await bela.getByTestId('tray-horizontal').boundingBox())!;
  const board = (await bela.getByTestId('board').boundingBox())!;
  await bela.mouse.move(tray.x + tray.width / 2, tray.y + tray.height / 2);
  await bela.mouse.down();
  await bela.mouse.move(board.x + board.width * 0.2, board.y + board.height * 0.2, { steps: 8 });
  await bela.mouse.up();
  await expect(bela.getByTestId('wall-preview')).toHaveAttribute('data-slot', /horizontal/);
  await expect(chen.getByTestId('wall')).toHaveCount(0);
  await bela.getByRole('button', { name: 'Place wall' }).click();
  for (const page of pages) {
    await expect(page.getByTestId('wall')).toHaveCount(1);
    await expect(page.getByTestId('walls-left-1')).toContainText('9');
  }

  // Refreshing restores the same seat and board.
  await chen.reload();
  await expect(chen.getByTestId('turn-indicator')).toHaveText('Your turn');
  await expect(chen.getByTestId('wall')).toHaveCount(1);

  await move(pages, 2, [10, 5], [9, 5]);
  await move(pages, 3, [5, 0], [5, 1]);
  await move(pages, 0, [1, 5], [2, 5]);
  await move(pages, 1, [5, 10], [5, 9]);
  await move(pages, 2, [9, 5], [10, 5]);
  await move(pages, 3, [5, 1], [5, 0]);
  await move(pages, 0, [2, 5], [3, 5]);
  await move(pages, 1, [5, 9], [5, 10]);
  await move(pages, 2, [10, 5], [9, 5]);
  await move(pages, 3, [5, 0], [5, 1]);
  await move(pages, 0, [3, 5], [4, 5]);
  await host.screenshot({ path: 'test-results/shots/board.png' });
  const fits = () => dev.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth);
  for (const viewport of [{ width: 360, height: 640 }, { width: 844, height: 390 }, { width: 390, height: 844 }]) {
    await dev.setViewportSize(viewport);
    expect(await fits()).toBe(true);
    await dev.screenshot({ path: `test-results/shots/fit-${viewport.width}.png` });
  }
  await dev.getByRole('button', { name: 'Game menu' }).tap();
  await expect(dev.getByRole('button', { name: 'Exit game' })).toBeVisible();
  await dev.screenshot({ path: 'test-results/shots/menu-phone.png' });
  await dev.getByRole('button', { name: 'Close menu' }).tap();
  await dev.screenshot({ path: 'test-results/shots/board-phone.png', fullPage: true });
  await move(pages, 1, [5, 10], [5, 9]);
  await move(pages, 2, [9, 5], [10, 5]);
  await move(pages, 3, [5, 1], [5, 0]);
  await move(pages, 0, [4, 5], [5, 5]);

  for (const [i, page] of pages.entries()) {
    await expect(page.getByTestId('celebration')).toHaveCount(1);
    await expect(page.getByRole('heading', { name: /Ankit wins/ })).toBeVisible();
    await expect(page.getByTestId('result-message')).toHaveText(
      i === 0 ? 'Congratulations, you hit the bullseye!' : 'Better luck next time!',
    );
  }
  await host.waitForTimeout(1500);
  await host.screenshot({ path: 'test-results/shots/win.png' });
  await dev.screenshot({ path: 'test-results/shots/win-phone.png' });
  await expect(bela.getByRole('button', { name: 'Play again' })).toHaveCount(0);

  await host.getByRole('button', { name: 'Play again' }).click();
  for (const page of pages) {
    await expect(page.getByTestId('celebration')).toHaveCount(0);
    await expect(page.getByTestId('wall')).toHaveCount(0);
    await expect(page.getByTestId('pawn-0')).toHaveAttribute('data-position', '0,5');
    await expect(page.getByTestId('walls-left-1')).toContainText('10');
    await expect(page.getByText(`Room ${code}`)).toBeAttached();
  }
  // The phone player places a wall by touch in the rematch.
  await move(pages, 0, [0, 5], [1, 5]);
  await move(pages, 1, [5, 10], [5, 9]);
  await move(pages, 2, [10, 5], [9, 5]);
  await expect(dev.getByTestId('turn-indicator')).toHaveText('Your turn');
  // Real touch events: drag the vertical wall from the tray onto the board.
  const touch = await dev.context().newCDPSession(dev);
  const drag = async (to: { x: number; y: number }) => {
    const from = (await dev.getByTestId('tray-vertical').boundingBox())!;
    const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    for (let i = 1; i <= 10; i++) {
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: start.x + ((to.x - start.x) * i) / 10, y: start.y + ((to.y - start.y) * i) / 10 }],
      });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };

  // Dropped off the board: the wall goes back.
  await drag({ x: 30, y: 30 });
  await expect(dev.getByTestId('wall-preview')).toHaveCount(0);
  await expect(dev.getByRole('button', { name: 'Place wall' })).toHaveCount(0);

  const area = (await dev.getByTestId('board').boundingBox())!;
  await drag({ x: area.x + area.width * 0.7, y: area.y + area.height * 0.7 });
  await expect(dev.getByTestId('wall-preview')).toHaveAttribute('data-slot', /vertical/);
  await dev.screenshot({ path: 'test-results/shots/wall-phone.png' });
  await dev.getByRole('button', { name: 'Place wall' }).tap();
  for (const page of pages) await expect(page.getByTestId('wall')).toHaveCount(1);
  for (const p of players) expect(p.errors).toEqual([]);
  for (const page of pages) await page.context().close();
});

test('host transfer, waiting for a lost player and ending the match', async ({ browser }) => {
  const { pages } = await seatFour(browser);
  const [host, bela] = pages as [Page, Page, Page, Page];
  await host.screenshot({ path: 'test-results/shots/lobby.png' });
  await startMatch(pages);

  await host.context().close();
  await expect(bela.getByText('Waiting for Ankit to reconnect')).toBeVisible();
  await expect(bela.getByTestId('player-card-1').getByLabel('Host')).toBeVisible();
  await bela.getByRole('button', { name: 'End match and return to lobby' }).click();
  for (const page of pages.slice(1)) {
    await expect(page.getByTestId('slot-0')).toContainText('Waiting');
  }
  for (const page of pages.slice(1)) await page.context().close();
});

test('home and instructions render', async ({ page }) => {
  await page.goto('/');
  await page.screenshot({ path: 'test-results/shots/home.png' });
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(page.getByRole('heading', { name: 'How to play' })).toBeVisible();
  await page.screenshot({ path: 'test-results/shots/rules.png', fullPage: true });
});

test('the home page offers a PWA install', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const manifest = await cdp.send('Page.getAppManifest');
  expect(manifest.errors).toEqual([]);
  // Test contexts are private windows, which Chrome never treats as installable.
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  expect(installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito')).toEqual([]);

  // Without a browser prompt the button explains how to install by hand.
  await page.getByRole('button', { name: 'Download app' }).click();
  await expect(page.getByRole('dialog')).toContainText('Add Bullseye to your phone');
  await page.screenshot({ path: 'test-results/shots/install.png' });
  await page.getByRole('button', { name: 'Close' }).click();

  // With a prompt it opens straight away, and the button disappears once installed.
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt'), {
      prompt: async () => {},
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    dispatchEvent(event);
  });
  await page.getByRole('button', { name: 'Download app' }).click();
  await expect(page.getByRole('button', { name: 'Download app' })).toHaveCount(0);
});

test('two players can start and play without waiting for four', async ({ browser }) => {
  const a = await openPlayer(browser, false);
  const b = await openPlayer(browser, true);
  await a.page.goto('/');
  await a.page.getByLabel('Enter your name').fill('Ankit');
  await a.page.getByRole('button', { name: 'Create room' }).click();
  const code = await a.page.getByTestId('room-code').innerText();
  await expect(a.page.getByText('Waiting for at least one more player')).toBeVisible();
  await b.page.goto(`/?room=${code}`);
  await b.page.getByLabel('Enter your name').fill('Bela');
  await b.page.getByRole('button', { name: 'Join room' }).click();
  for (const { page } of [a, b]) await page.getByRole('button', { name: "I'm ready" }).click();
  await expect(a.page.getByRole('button', { name: 'Start game' })).toBeEnabled();
  await a.page.getByRole('button', { name: 'Start game' }).click();
  for (const { page } of [a, b]) {
    await expect(page.getByTestId('board')).toBeVisible();
    await expect(page.getByTestId('pawn-2')).toHaveCount(0);
  }
  await move([a.page, b.page], 0, [0, 5], [1, 5]);
  await expect(b.page.getByTestId('turn-indicator')).toHaveText('Your turn');
  await b.page.screenshot({ path: 'test-results/shots/two-players.png' });
  expect([...a.errors, ...b.errors]).toEqual([]);
  await a.page.context().close();
  await b.page.context().close();
});
