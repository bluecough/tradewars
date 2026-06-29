"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Session = void 0;
const auth_1 = require("../auth");
const commands_1 = require("./commands");
const ansi_1 = require("./ansi");
const render_1 = require("./render");
const MIN_PASSWORD_LEN = 4;
class Session {
    constructor(universe, transport) {
        this.universe = universe;
        this.transport = transport;
        this.playerId = '';
        this.state = 'enter_username';
        this.pendingUsername = '';
        this.pendingPassword = '';
        this.player = null;
    }
    // SessionHandle implementation, used by Universe to push async messages.
    send(text) {
        this.transport.sendOutput(`\r\n${text}\r\n`);
    }
    start() {
        this.transport.sendOutput((0, ansi_1.clearScreen)() + (0, render_1.welcomeBanner)());
        this.askUsername();
    }
    handleDisconnect() {
        if (this.player) {
            this.universe.unregisterSession(this.player.id);
            this.universe.broadcast((0, ansi_1.dim)(`${this.player.username} has logged off.`));
        }
    }
    handleLine(raw) {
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
    askUsername() {
        this.state = 'enter_username';
        this.transport.setMode('normal');
        this.transport.sendOutput('\r\nEnter your callsign, or NEW to register: ');
    }
    onUsername(name) {
        if (!name)
            return this.askUsername();
        if (name.toUpperCase() === 'NEW') {
            this.state = 'enter_username_new';
            this.transport.sendOutput('\r\nChoose a callsign (3-16 letters, numbers, _ or -): ');
            return;
        }
        const existing = this.universe.findPlayerByUsername(name);
        if (!existing) {
            this.transport.sendOutput((0, ansi_1.red)('\r\nNo trader by that callsign. Type NEW to register.'));
            return this.askUsername();
        }
        if (this.universe.sessions.has(existing.id)) {
            this.transport.sendOutput((0, ansi_1.red)('\r\nThat callsign is already logged in elsewhere.'));
            return this.askUsername();
        }
        this.pendingUsername = existing.username;
        this.state = 'enter_password_login';
        this.transport.setMode('password');
        this.transport.sendOutput('\r\nPassword: ');
    }
    onPasswordLogin(password) {
        const existing = this.universe.findPlayerByUsername(this.pendingUsername);
        this.transport.setMode('normal');
        if (!existing || !(0, auth_1.verifyPassword)(password, existing.salt, existing.passwordHash)) {
            this.transport.sendOutput((0, ansi_1.red)('\r\nIncorrect password.'));
            return this.askUsername();
        }
        this.logIn(existing);
    }
    onNewUsername(name) {
        if (!(0, auth_1.isValidUsername)(name)) {
            this.transport.sendOutput((0, ansi_1.red)('\r\nInvalid callsign. Use 3-16 letters, numbers, _ or -.'));
            this.transport.sendOutput('Choose a callsign: ');
            return;
        }
        if (this.universe.findPlayerByUsername(name)) {
            this.transport.sendOutput((0, ansi_1.red)(`\r\nCallsign "${name}" is already taken.`));
            this.transport.sendOutput('Choose a callsign: ');
            return;
        }
        this.pendingUsername = name;
        this.state = 'enter_password_new1';
        this.transport.setMode('password');
        this.transport.sendOutput(`\r\nChoose a password (min ${MIN_PASSWORD_LEN} characters): `);
    }
    onNewPassword1(password) {
        if (password.length < MIN_PASSWORD_LEN) {
            this.transport.sendOutput((0, ansi_1.red)(`\r\nToo short. Minimum ${MIN_PASSWORD_LEN} characters.`));
            this.transport.sendOutput('Choose a password: ');
            return;
        }
        this.pendingPassword = password;
        this.state = 'enter_password_new2';
        this.transport.sendOutput('\r\nConfirm password: ');
    }
    onNewPassword2(password) {
        this.transport.setMode('normal');
        if (password !== this.pendingPassword) {
            this.transport.sendOutput((0, ansi_1.red)('\r\nPasswords did not match. Starting over.'));
            this.state = 'enter_password_new1';
            this.transport.setMode('password');
            this.transport.sendOutput(`Choose a password (min ${MIN_PASSWORD_LEN} characters): `);
            return;
        }
        const player = this.universe.createPlayer(this.pendingUsername, this.pendingPassword);
        this.transport.sendOutput((0, ansi_1.green)(`\r\nWelcome to the galaxy, ${player.username}!`));
        this.logIn(player);
    }
    logIn(player) {
        this.player = player;
        this.playerId = player.id;
        this.universe.refreshTurns(player);
        player.lastSeen = Date.now();
        this.universe.registerSession(this);
        this.universe.broadcast((0, ansi_1.yellow)(`${player.username} has logged on.`), player.id);
        this.state = 'playing';
        this.transport.setMode('normal');
        this.transport.sendOutput(`\r\n${(0, ansi_1.green)(`Logged in as ${player.username}.`)}\r\n${(0, render_1.sectorView)(this.universe, player)}\r\n`);
        this.printPrompt();
    }
    // --- Gameplay ----------------------------------------------------------
    onCommand(line) {
        if (!this.player)
            return this.askUsername();
        const result = (0, commands_1.handleCommand)({ universe: this.universe, player: this.player }, line);
        this.transport.sendOutput(`\r\n${result.text}`);
        if (result.quit) {
            this.handleDisconnect();
            this.transport.close();
            return;
        }
        this.printPrompt();
    }
    printPrompt() {
        if (!this.player)
            return;
        this.transport.sendOutput(`\r\n${(0, render_1.statusLine)(this.player)}\r\n${(0, render_1.prompt)()}`);
    }
}
exports.Session = Session;
