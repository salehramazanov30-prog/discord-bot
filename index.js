const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { joinVoiceChannel, getVoiceConnection } = require('@discordjs/voice');
const fs = require('fs');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
  ],
});

const TOKEN = process.env.TOKEN;
const GUILD_ID = '1280556034783576248';
const SAHIB_ID = '1280194715861647474';

// ── İZİN DOSYASI ─────────────────────────────────────────────────
const IZIN_DOSYASI = './izinler.json';

function izinleriYukle() {
  if (!fs.existsSync(IZIN_DOSYASI)) {
    fs.writeFileSync(IZIN_DOSYASI, JSON.stringify([]));
    return new Set();
  }
  const data = JSON.parse(fs.readFileSync(IZIN_DOSYASI, 'utf8'));
  return new Set(data);
}

function izinleriKaydet(set) {
  fs.writeFileSync(IZIN_DOSYASI, JSON.stringify([...set]));
}

const izinliKisiler = izinleriYukle();

function sahipMi(userId) {
  return userId === SAHIB_ID;
}

function izinliMi(userId) {
  return sahipMi(userId) || izinliKisiler.has(userId);
}

// ── KOMUTLAR ─────────────────────────────────────────────────────
const commands = [
  new SlashCommandBuilder()
    .setName('izin')
    .setDescription('Kullanıcıya bot izni verir (Sadece sahip)')
    .addUserOption(o => o.setName('kisi').setDescription('İzin verilecek kişi').setRequired(true)),

  new SlashCommandBuilder()
    .setName('izinkaldır')
    .setDescription('Kullanıcının bot iznini kaldırır (Sadece sahip)')
    .addUserOption(o => o.setName('kisi').setDescription('İzni kaldırılacak kişi').setRequired(true)),

  new SlashCommandBuilder()
    .setName('izinliler')
    .setDescription('İzinli kullanıcıları listeler'),

  new SlashCommandBuilder()
    .setName('ses')
    .setDescription('Botu bir ses kanalına bağlar')
    .addChannelOption(o => o.setName('kanal').setDescription('Girilecek ses kanalı').setRequired(false)),

  new SlashCommandBuilder()
    .setName('sessiz')
    .setDescription('Botu ses kanalından çıkarır'),

  new SlashCommandBuilder()
    .setName('sahib')
    .setDescription('Botun sahibini gösterir'),

  new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Botun gecikmesini gösterir'),

  new SlashCommandBuilder()
    .setName('sunucu')
    .setDescription('Sunucu bilgilerini gösterir'),

  new SlashCommandBuilder()
    .setName('kullanici')
    .setDescription('Kullanıcı bilgilerini gösterir')
    .addUserOption(o => o.setName('kisi').setDescription('Bilgi alınacak kişi').setRequired(false)),

  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kullanıcıyı sunucudan atar')
    .addUserOption(o => o.setName('kisi').setDescription('Atılacak kişi').setRequired(true))
    .addStringOption(o => o.setName('sebep').setDescription('Sebep').setRequired(false)),

  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Kullanıcıyı banlar')
    .addUserOption(o => o.setName('kisi').setDescription('Banlanacak kişi').setRequired(true))
    .addStringOption(o => o.setName('sebep').setDescription('Sebep').setRequired(false)),

  new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Kullanıcıyı susturur')
    .addUserOption(o => o.setName('kisi').setDescription('Susturulacak kişi').setRequired(true))
    .addIntegerOption(o => o.setName('dakika').setDescription('Kaç dakika? (varsayılan: 10)').setRequired(false)),

  new SlashCommandBuilder()
    .setName('temizle')
    .setDescription('Belirtilen sayıda mesajı siler')
    .addIntegerOption(o => o.setName('sayi').setDescription('Silinecek mesaj sayısı (max 100)').setRequired(true)),

  // ── /rol ────────────────────────────────────────────────────────
  new SlashCommandBuilder()
    .setName('rol')
    .setDescription('Kullanıcıya rol verir')
    .addUserOption(o => o.setName('kisi').setDescription('Rol verilecek kişi').setRequired(true))
    .addRoleOption(o => o.setName('rol').setDescription('Verilecek rol').setRequired(true)),

  // ── /rolal ──────────────────────────────────────────────────────
  new SlashCommandBuilder()
    .setName('rolal')
    .setDescription('Kullanıcıdan rol alır')
    .addUserOption(o => o.setName('kisi').setDescription('Rolü alınacak kişi').setRequired(true))
    .addRoleOption(o => o.setName('rol').setDescription('Alınacak rol').setRequired(true)),

].map(cmd => cmd.toJSON());

// ── BOT HAZIR ────────────────────────────────────────────────────
client.once('ready', async () => {
  console.log(`✅ Bot online: ${client.user.tag}`);
  console.log(`📋 Kayıtlı izinli kişi sayısı: ${izinliKisiler.size}`);

  try {
    const rest = new REST({ version: '10' }).setToken(TOKEN);
    await rest.put(Routes.applicationGuildCommands(client.user.id, GUILD_ID), { body: commands });
    console.log('✅ Komutlar sunucuya kaydedildi!');
    await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
    console.log('✅ Global komutlar kaydedildi!');
  } catch (err) {
    console.error('❌ Komut kayıt hatası:', err);
  }
});

// ── KOMUT DİNLEYİCİ ─────────────────────────────────────────────
client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName, user } = interaction;

  // ── /izin ────────────────────────────────────────────────────────
  if (commandName === 'izin') {
    if (!sahipMi(user.id)) {
      return interaction.reply({ content: '❌ Bu komutu sadece bot sahibi kullanabilir!', ephemeral: true });
    }
    const hedef = interaction.options.getUser('kisi');
    if (hedef.id === SAHIB_ID) {
      return interaction.reply({ content: '❌ Sahip zaten tam yetkiye sahip!', ephemeral: true });
    }
    izinliKisiler.add(hedef.id);
    izinleriKaydet(izinliKisiler);
    return interaction.reply({ content: `✅ **${hedef.username}** kalıcı olarak izin listesine eklendi!` });
  }

  // ── /izinkaldır ──────────────────────────────────────────────────
  if (commandName === 'izinkaldır') {
    if (!sahipMi(user.id)) {
      return interaction.reply({ content: '❌ Bu komutu sadece bot sahibi kullanabilir!', ephemeral: true });
    }
    const hedef = interaction.options.getUser('kisi');
    izinliKisiler.delete(hedef.id);
    izinleriKaydet(izinliKisiler);
    return interaction.reply({ content: `✅ **${hedef.username}** izin listesinden çıkarıldı!` });
  }

  // ── /izinliler ───────────────────────────────────────────────────
  if (commandName === 'izinliler') {
    if (!sahipMi(user.id)) {
      return interaction.reply({ content: '❌ Bu komutu sadece bot sahibi kullanabilir!', ephemeral: true });
    }
    if (izinliKisiler.size === 0) {
      return interaction.reply({ content: '📋 İzin listesi boş.' });
    }
    const liste = [...izinliKisiler].map(id => `<@${id}>`).join('\n');
    return interaction.reply({ content: `📋 **İzinli Kullanıcılar:**\n${liste}` });
  }

  // ── Diğer komutlar için izin kontrolü ────────────────────────────
  if (!izinliMi(user.id)) {
    return interaction.reply({
      content: '❌ Bu botu kullanma izniniz yok!',
      ephemeral: true,
    });
  }

  // ── /sahib ───────────────────────────────────────────────────────
  if (commandName === 'sahib') {
    await interaction.channel.send('👑 **Saleh**');
    return interaction.reply({ content: '✅', ephemeral: true });
  }

  // ── /ses ─────────────────────────────────────────────────────────
  if (commandName === 'ses') {
    const targetChannel =
      interaction.options.getChannel('kanal') ??
      interaction.member?.voice?.channel;

    if (!targetChannel) {
      return interaction.reply({ content: '❌ Önce bir ses kanalına gir!', ephemeral: true });
    }
    if (!targetChannel.isVoiceBased()) {
      return interaction.reply({ content: '❌ Seçilen kanal bir ses kanalı değil!', ephemeral: true });
    }
    try {
      joinVoiceChannel({
        channelId: targetChannel.id,
        guildId: interaction.guild.id,
        adapterCreator: interaction.guild.voiceAdapterCreator,
      });
      return interaction.reply({ content: `🎤 **${targetChannel.name}** kanalına girildi!` });
    } catch (err) {
      return interaction.reply({ content: '❌ Bir hata oluştu.', ephemeral: true });
    }
  }

  // ── /sessiz ──────────────────────────────────────────────────────
  if (commandName === 'sessiz') {
    const connection = getVoiceConnection(interaction.guild.id);
    if (!connection) {
      return interaction.reply({ content: '❌ Bot zaten ses kanalında değil.', ephemeral: true });
    }
    connection.destroy();
    return interaction.reply({ content: '👋 Ses kanalından çıkıldı.' });
  }

  // ── /ping ────────────────────────────────────────────────────────
  if (commandName === 'ping') {
    return interaction.reply({ content: `🏓 Pong! Gecikme: **${client.ws.ping}ms**` });
  }

  // ── /sunucu ──────────────────────────────────────────────────────
  if (commandName === 'sunucu') {
    const guild = interaction.guild;
    const embed = new EmbedBuilder()
      .setTitle(`📊 ${guild.name}`)
      .setThumbnail(guild.iconURL())
      .addFields(
        { name: '👑 Kurucu', value: `<@${guild.ownerId}>`, inline: true },
        { name: '👥 Üye Sayısı', value: `${guild.memberCount}`, inline: true },
        { name: '📅 Oluşturulma', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
        { name: '💬 Kanal Sayısı', value: `${guild.channels.cache.size}`, inline: true },
        { name: '😀 Emoji Sayısı', value: `${guild.emojis.cache.size}`, inline: true },
        { name: '🚀 Boost', value: `${guild.premiumSubscriptionCount || 0}`, inline: true },
      )
      .setColor(0x5865F2)
      .setFooter({ text: `ID: ${guild.id}` });
    return interaction.reply({ embeds: [embed] });
  }

  // ── /kullanici ───────────────────────────────────────────────────
  if (commandName === 'kullanici') {
    const hedefUser = interaction.options.getUser('kisi') ?? user;
    const member = interaction.guild.members.cache.get(hedefUser.id);
    const embed = new EmbedBuilder()
      .setTitle(`👤 ${hedefUser.username}`)
      .setThumbnail(hedefUser.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: '🏷️ Kullanıcı Adı', value: hedefUser.tag, inline: true },
        { name: '🆔 ID', value: hedefUser.id, inline: true },
        { name: '📅 Hesap Açılışı', value: `<t:${Math.floor(hedefUser.createdTimestamp / 1000)}:D>`, inline: true },
        { name: '📥 Sunucuya Katılım', value: member ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:D>` : 'Bilinmiyor', inline: true },
        { name: '🎭 Roller', value: member ? member.roles.cache.filter(r => r.id !== interaction.guild.id).map(r => `<@&${r.id}>`).join(', ') || 'Yok' : 'Bilinmiyor' },
      )
      .setColor(0x5865F2);
    return interaction.reply({ embeds: [embed] });
  }

  // ── /kick ────────────────────────────────────────────────────────
  if (commandName === 'kick') {
    const target = interaction.options.getMember('kisi');
    const sebep = interaction.options.getString('sebep') ?? 'Sebep belirtilmedi';
    if (!target) return interaction.reply({ content: '❌ Kullanıcı bulunamadı.', ephemeral: true });
    if (!target.kickable) return interaction.reply({ content: '❌ Bu kişiyi atamazsın.', ephemeral: true });
    await target.kick(sebep);
    return interaction.reply({ content: `✅ **${target.user.tag}** atıldı. Sebep: ${sebep}` });
  }

  // ── /ban ─────────────────────────────────────────────────────────
  if (commandName === 'ban') {
    const target = interaction.options.getMember('kisi');
    const sebep = interaction.options.getString('sebep') ?? 'Sebep belirtilmedi';
    if (!target) return interaction.reply({ content: '❌ Kullanıcı bulunamadı.', ephemeral: true });
    if (!target.bannable) return interaction.reply({ content: '❌ Bu kişiyi banlayamazsın.', ephemeral: true });
    await target.ban({ reason: sebep });
    return interaction.reply({ content: `🔨 **${target.user.tag}** banlandı. Sebep: ${sebep}` });
  }

  // ── /mute ────────────────────────────────────────────────────────
  if (commandName === 'mute') {
    const target = interaction.options.getMember('kisi');
    const dakika = interaction.options.getInteger('dakika') ?? 10;
    if (!target) return interaction.reply({ content: '❌ Kullanıcı bulunamadı.', ephemeral: true });
    if (!target.moderatable) return interaction.reply({ content: '❌ Bu kişiyi sustuamazsın.', ephemeral: true });
    await target.timeout(dakika * 60 * 1000);
    return interaction.reply({ content: `🔇 **${target.user.tag}** ${dakika} dakika susturuldu.` });
  }

  // ── /temizle ─────────────────────────────────────────────────────
  if (commandName === 'temizle') {
    const sayi = Math.min(interaction.options.getInteger('sayi'), 100);
    await interaction.channel.bulkDelete(sayi, true);
    const msg = await interaction.reply({ content: `🗑️ **${sayi}** mesaj silindi.` });
    setTimeout(() => msg.delete().catch(() => {}), 3000);
  }

  // ── /rol ─────────────────────────────────────────────────────────
  if (commandName === 'rol') {
    const hedefMember = interaction.options.getMember('kisi');
    const hedefRol = interaction.options.getRole('rol');

    if (!hedefMember) {
      return interaction.reply({ content: '❌ Kullanıcı bulunamadı.', ephemeral: true });
    }
    if (!hedefRol) {
      return interaction.reply({ content: '❌ Rol bulunamadı.', ephemeral: true });
    }

    // Botun bu rolü yönetip yönetemeyeceğini kontrol et
    const botMember = interaction.guild.members.me;
    if (hedefRol.position >= botMember.roles.highest.position) {
      return interaction.reply({ content: '❌ Bu rolü veremem, rolüm bu rolden düşük veya eşit!', ephemeral: true });
    }

    // Kullanıcı zaten bu role sahip mi?
    if (hedefMember.roles.cache.has(hedefRol.id)) {
      return interaction.reply({ content: `❌ **${hedefMember.user.tag}** zaten <@&${hedefRol.id}> rolüne sahip!`, ephemeral: true });
    }

    try {
      await hedefMember.roles.add(hedefRol);
      const embed = new EmbedBuilder()
        .setTitle('✅ Rol Verildi')
        .addFields(
          { name: '👤 Kullanıcı', value: `<@${hedefMember.id}>`, inline: true },
          { name: '🎭 Rol', value: `<@&${hedefRol.id}>`, inline: true },
          { name: '👮 İşlemi Yapan', value: `<@${user.id}>`, inline: true },
        )
        .setColor(0x57F287)
        .setTimestamp();
      return interaction.reply({ embeds: [embed] });
    } catch (err) {
      return interaction.reply({ content: '❌ Rol verilirken bir hata oluştu.', ephemeral: true });
    }
  }

  // ── /rolal ───────────────────────────────────────────────────────
  if (commandName === 'rolal') {
    const hedefMember = interaction.options.getMember('kisi');
    const hedefRol = interaction.options.getRole('rol');

    if (!hedefMember) {
      return interaction.reply({ content: '❌ Kullanıcı bulunamadı.', ephemeral: true });
    }
    if (!hedefRol) {
      return interaction.reply({ content: '❌ Rol bulunamadı.', ephemeral: true });
    }

    // Botun bu rolü yönetip yönetemeyeceğini kontrol et
    const botMember = interaction.guild.members.me;
    if (hedefRol.position >= botMember.roles.highest.position) {
      return interaction.reply({ content: '❌ Bu rolü alamam, rolüm bu rolden düşük veya eşit!', ephemeral: true });
    }

    // Kullanıcı bu role sahip mi?
    if (!hedefMember.roles.cache.has(hedefRol.id)) {
      return interaction.reply({ content: `❌ **${hedefMember.user.tag}** zaten <@&${hedefRol.id}> rolüne sahip değil!`, ephemeral: true });
    }

    try {
      await hedefMember.roles.remove(hedefRol);
      const embed = new EmbedBuilder()
        .setTitle('🗑️ Rol Alındı')
        .addFields(
          { name: '👤 Kullanıcı', value: `<@${hedefMember.id}>`, inline: true },
          { name: '🎭 Rol', value: `<@&${hedefRol.id}>`, inline: true },
          { name: '👮 İşlemi Yapan', value: `<@${user.id}>`, inline: true },
        )
        .setColor(0xED4245)
        .setTimestamp();
      return interaction.reply({ embeds: [embed] });
    } catch (err) {
      return interaction.reply({ content: '❌ Rol alınırken bir hata oluştu.', ephemeral: true });
    }
  }
});

client.login(TOKEN);
