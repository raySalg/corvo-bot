const { PermissionFlagsBits } = require('discord.js');
const { sendEphemeral } = require('./interactionReply');

const ACCESS_DENIED_MESSAGE =
  '### Acesso negado\nApenas **administradores** do servidor podem usar este comando.';

const ROLE_MANAGER_DENIED_MESSAGE =
  '### Acesso negado\nApenas membros da equipe com permissão de **Gerenciar Cargos** podem usar este recurso.';

function memberIsAdmin(member) {
  if (!member?.permissions) return false;
  return (BigInt(member.permissions) & BigInt(PermissionFlagsBits.Administrator)) !== 0n;
}

function memberCanManageRoles(member) {
  if (!member?.permissions) return false;
  const bits = BigInt(member.permissions);
  return (
    (bits & BigInt(PermissionFlagsBits.Administrator)) !== 0n ||
    (bits & BigInt(PermissionFlagsBits.ManageRoles)) !== 0n
  );
}

function isAdmin(interaction) {
  if (interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return true;
  }

  return memberIsAdmin(interaction.member);
}

function isRoleManager(interaction) {
  if (
    interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) ||
    interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles)
  ) {
    return true;
  }

  return memberCanManageRoles(interaction.member);
}

async function requireAdmin(interaction) {
  if (!isAdmin(interaction)) {
    await sendEphemeral(interaction, ACCESS_DENIED_MESSAGE);
    return false;
  }
  return true;
}

async function requireRoleManager(interaction) {
  if (!isRoleManager(interaction)) {
    await sendEphemeral(interaction, ROLE_MANAGER_DENIED_MESSAGE);
    return false;
  }
  return true;
}

module.exports = {
  isAdmin,
  memberIsAdmin,
  requireAdmin,
  isRoleManager,
  memberCanManageRoles,
  requireRoleManager,
  ACCESS_DENIED_MESSAGE,
  ROLE_MANAGER_DENIED_MESSAGE,
};
