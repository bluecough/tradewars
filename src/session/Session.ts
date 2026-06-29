import type { SessionHandle, Universe } from '../engine/Universe';
import { PlayerRecord } from '../types';
import { hashPassword, isValidUsername, verifyPassword } from '../auth';
import { handleCommand } from './commands';
import { clearScreen, dim, green, red, yellow } from './ansi';
import { prompt, sectorView, statusLine, welcomeBanner } from './render';

type LoginState =
  | 'enter_username'
  | 'enter_password_login'
  | 'enter_username_new'
  | 'enter_password_new1'
  | 'enter_password_new2'
  | 'playing';

export type OutputMode = 'normal' | 'password';

export interface SessionTransport {
  sendOutput(text: string): void;
  setMode(mode: OutputMode): void;
  close(): void;
}

const MIN_PASSWORD_LEN = 4;

export class Session implements SessionHandle {
  playerId = '';

  private state: LoginState = 'enter_username';
  private pendingUsername = '';
  private pendingPassword = '';
  private player: PlayerRecord | null = null;

  constructor(
    private universe: Universe,
    private transport: SessionTransport,
  ) {}

  // SessionHandle implementation, used by Universe to push async messages.
  send(text: string) {
    this.transport.sendOutput(`\r\n${text}\r\n`);
  }

  start() {
    this.transport.sendOutput(clearScreen() + welcomeBanner());
    this.askUsername();
  }

  handleDisconnect() {
    if (this.player) {
      this.universe.unregisterSession(this.player.id);
      this.universe.broadcast(dim(`${this.player.username} has logged off.`));
    }
  }

  handleLine(raw: string) {
    const line = raw.replace(/[\r\n]+$/, '');
    switch (this.state) {
      case 'enter_username':
        return this.onUsername(line.trim());
      case 'enter_password_login':
        return this.onPasswordLogin(line);
      case 'enter_username_new':
        return this.onNewUsername(line.trim());
      case 'enter_password_new1':
        return this.onNewPassword1(line);
      case 'enter_password_new2':
        return this.onNewPassword2(line);
      case 'playing':
        return this.onCommand(line);
    }
  }

  // --- Login flow ------------------------------------------------------

  private askUsername() {
    this.state = 'enter_username';
    this.transport.setMode('normal');
    this.transport.sendOutput('\r\nEnter your callsign, or NEW to register: ');
  }

  private onUsername(name: string) {
    if (!name) return this.askUsername();
    if (name.toUpperCase() === 'NEW') {
      this.state = 'enter_username_new';
      this.transport.sendOutput('\r\nChoose a callsign (3-16 letters, numbers, _ or -): ');
      return;
    }
    const existing = this.universe.findPlayerByUsername(name);
    if (!existing) {
      this.transport.sendOutput(red('\r\nNo trader by that callsign. Type NEW to register.'));
      return this.askUsername();
    }
    if (this.universe.sessions.has(existing.id)) {
      this.transport.sendOutput(red('\r\nThat callsign is already logged in elsewhere.'));
      return this.askUsername();
    }
    this.pendingUsername = existing.username;
    this.state = 'enter_password_login';
    this.transport.setMode('password');
    this.transport.sendOutput('\r\nPassword: ');
  }

  private onPasswordLogin(password: string) {
    const existing = this.universe.findPlayerByUsername(this.pendingUsername);
    this.transport.setMode('normal');
    if (!existing || !verifyPassword(password, existing.salt, existing.passwordHash)) {
      this.transport.sendOutput(red('\r\nIncorrect password.'));
      return this.askUsername();
    }
    this.logIn(existing);
  }

  private onNewUsername(name: string) {
    if (!isValidUsername(name)) {
      this.transport.sendOutput(red('\r\nInvalid callsign. Use 3-16 letters, numbers, _ or -.'));
      this.transport.sendOutput('Choose a callsign: ');
      return;
    }
    if (this.universe.findPlayerByUsername(name)) {
      this.transport.sendOutput(red(`\r\nCallsign "${name}" is already taken.`));
      this.transport.sendOutput('Choose a callsign: ');
      return;
    }
    this.pendingUsername = name;
    this.state = 'enter_password_new1';
    this.transport.setMode('password');
    this.transport.sendOutput(`\r\nChoose a password (min ${MIN_PASSWORD_LEN} characters): `);
  }

  private onNewPassword1(password: string) {
    if (password.length < MIN_PASSWORD_LEN) {
      this.transport.sendOutput(red(`\r\nToo short. Minimum ${MIN_PASSWORD_LEN} characters.`));
      this.transport.sendOutput('Choose a password: ');
      return;
    }
    this.pendingPassword = password;
    this.state = 'enter_password_new2';
    this.transport.sendOutput('\r\nConfirm password: ');
  }

  private onNewPassword2(password: string) {
    this.transport.setMode('normal');
    if (password !== this.pendingPassword) {
      this.transport.sendOutput(red('\r\nPasswords did not match. Starting over.'));
      this.state = 'enter_password_new1';
      this.transport.setMode('password');
      this.transport.sendOutput(`Choose a password (min ${MIN_PASSWORD_LEN} characters): `);
      return;
    }
    const player = this.universe.createPlayer(this.pendingUsername, this.pendingPassword);
    this.transport.sendOutput(green(`\r\nWelcome to the galaxy, ${player.username}!`));
    this.logIn(player);
  }

  private logIn(player: PlayerRecord) {
    this.player = player;
    this.playerId = player.id;
    this.universe.refreshTurns(player);
    player.lastSeen = Date.now();
    this.universe.registerSession(this);
    this.universe.broadcast(yellow(`${player.username} has logged on.`), player.id);
    this.state = 'playing';
    this.transport.setMode('normal');
    this.transport.sendOutput(
      `\r\n${green(`Logged in as ${player.username}.`)}\r\n${sectorView(this.universe, player)}\r\n`,
    );
    this.printPrompt();
  }

  // --- Gameplay ----------------------------------------------------------

  private onCommand(line: string) {
    if (!this.player) return this.askUsername();
    const result = handleCommand({ universe: this.universe, player: this.player }, line);
    this.transport.sendOutput(`\r\n${result.text}`);
    if (result.quit) {
      this.handleDisconnect();
      this.transport.close();
      return;
    }
    this.printPrompt();
  }

  private printPrompt() {
    if (!this.player) return;
    this.transport.sendOutput(`\r\n${statusLine(this.player)}\r\n${prompt()}`);
  }
}
