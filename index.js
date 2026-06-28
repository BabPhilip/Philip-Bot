// ========== SETTINGS - EDIT THIS ONLY ==========
const SETTINGS = {
    ownerName: "Your Name",
    ownerNumber: "2348012345678", // country code, no + or spaces

    prefix: ".",
    botName: "AlphaBot",

    autoPair: true,

    groupFeatures: {
        welcome: true,
        goodbye: true,
        antilink: true,
        antibadword: true,
        antistatus: false
    },

    badWords: ["fuck", "bitch", "nigga"],

    autoViewStatus: false,
    autoReact: false,
    reactEmoji: "❤️",

    messages: {
        welcome: "Welcome @user to @group!",
        goodbye: "Goodbye @user",
        kick: "@user was removed",
        warn: "@user has been warned. Warns: @warns/3",
        notOwner: "Only owner can use this command"
    }
}
// ========== END SETTINGS ==========

const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');

const client = new Client({
    authStrategy: new LocalAuth({ dataPath: './session' }),
    puppeteer: { args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] }
});

client.on('ready', () => console.log(`${SETTINGS.botName} ready! Owner: ${SETTINGS.ownerNumber}`));
client.initialize();

// Pairing code
setTimeout(async () => {
    if (!client.info && SETTINGS.autoPair) {
        try {
            await client.waitForReady();
            const code = await client.requestPairingCode(SETTINGS.ownerNumber);
            console.log(`\n====== PAIRING CODE: ${code} ======\nGo to WhatsApp > Settings > Linked Devices > Link with phone number\n`);
        } catch (e) { console.log('Pairing error:', e); }
    }
}, 5000);

// Welcome/Goodbye
client.on('group_join', async notif => {
    if (!SETTINGS.groupFeatures.welcome) return;
    const chat = await notif.getChat();
    chat.sendMessage(SETTINGS.messages.welcome.replace('@user', `@${notif.id.participant.split('@')[0]}`).replace('@group', chat.name));
});

client.on('group_leave', async notif => {
    if (!SETTINGS.groupFeatures.goodbye) return;
    const chat = await notif.getChat();
    chat.sendMessage(SETTINGS.messages.goodbye.replace('@user', `@${notif.id.participant.split('@')[0]}`));
});

// Main message handler
client.on('message', async msg => {
    const chat = await msg.getChat();
    const isGroup = chat.isGroup;
    const isOwner = msg.from.split('@')[0] === SETTINGS.ownerNumber;

    // Antilink
    if (isGroup && SETTINGS.groupFeatures.antilink && msg.body.includes('chat.whatsapp.com')) {
        const participant = chat.participants.find(p => p.id._serialized === msg.author);
        if (participant && !participant.isAdmin) {
            await msg.delete();
            msg.reply('No links allowed here!');
        }
    }

    // Antibadword
    if (SETTINGS.groupFeatures.antibadword) {
        if (SETTINGS.badWords.some(word => msg.body.toLowerCase().includes(word))) {
            await msg.delete();
            msg.reply('Bad word detected and deleted');
        }
    }

    // Auto view status
    if (SETTINGS.autoViewStatus && msg.isStatus) {
        await msg.sendSeen();
    }

    // Auto react
    if (SETTINGS.autoReact && !msg.isStatus) {
        await msg.react(SETTINGS.reactEmoji);
    }

    // Commands
    if (!msg.body.startsWith(SETTINGS.prefix)) return;
    const args = msg.body.slice(SETTINGS.prefix.length).trim().split(/ +/);
    const cmd = args.shift().toLowerCase();

    // Group commands
    if (['kick', 'ban', 'mute', 'unmute', 'warn'].includes(cmd)) {
        if (!isGroup) return msg.reply('Group only');
        const quoted = await msg.getQuotedMessage();
        const target = quoted ? quoted.author : msg.mentionedIds[0];
        if (!target) return msg.reply('Reply to user or mention them');

        if (['kick', 'ban'].includes(cmd)) {
            if (!isOwner) return msg.reply(SETTINGS.messages.notOwner);
            await chat.removeParticipants([target]);
            msg.reply(SETTINGS.messages.kick.replace('@user', `@${target.split('@')[0]}`));
        }
        if (cmd === 'mute') {
            await chat.setMessagesAdminsOnly(true);
            msg.reply('Group muted');
        }
        if (cmd === 'unmute') {
            await chat.setMessagesAdminsOnly(false);
            msg.reply('Group unmuted');
        }
        if (cmd === 'warn') {
            msg.reply(SETTINGS.messages.warn.replace('@user', `@${target.split('@')[0]}`).replace('@warns', '1'));
        }
    }

    // Tools commands
    if (cmd === 'ping') msg.reply('pong');

    if (cmd === 'help') {
        msg.reply(`*${SETTINGS.botName} Commands*\n\nGroup: ${SETTINGS.prefix}kick ${SETTINGS.prefix}ban ${SETTINGS.prefix}warn ${SETTINGS.prefix}mute ${SETTINGS.prefix}unmute\nTools: ${SETTINGS.prefix}vv ${SETTINGS.prefix}ping ${SETTINGS.prefix}help\nGames: ${SETTINGS.prefix}guess ${SETTINGS.prefix}tictactoe\nEdit SETTINGS at top of index.js to change owner + features`);
    }

    if (cmd === 'vv') {
        const quoted = await msg.getQuotedMessage();
        if (quoted && quoted.hasMedia) {
            const media = await quoted.downloadMedia();
            await client.sendMessage(msg.from, media, { caption: 'View Once' });
            msg.reply('Sent');
        } else {
            msg.reply('Reply to a view-once photo/video with .vv');
        }
    }

    // Games
    if (cmd === 'guess') {
        const num = Math.floor(Math.random() * 10) + 1;
        msg.reply(`Guess a number between 1-10`);
    }
});
