//const mysql = require('mysql2/promise');
import mysql from "mysql2/promise";
import md5 from "md5";

// const connection = mysql.createPool({
//     host: 'localhost',
//     user: 'root',
//     password: '',
//     database: 'lawra',
// });
const dbConfig = {
  host:
    process.env.MYSQLHOST ||
    process.env.DB_HOST ||
    process.env.DATABASE_HOST ||
    "localhost",
  user:
    process.env.MYSQLUSER ||
    process.env.DB_USER ||
    process.env.DATABASE_USER ||
    "",
  password:
    process.env.MYSQLPASSWORD ||
    process.env.DB_PASSWORD ||
    process.env.DATABASE_PASSWORD ||
    "",
  database:
    process.env.MYSQLDATABASE ||
    process.env.DB_NAME ||
    process.env.DATABASE_NAME ||
    "",
  port: Number(
    process.env.MYSQLPORT ||
      process.env.DB_PORT ||
      process.env.DATABASE_PORT ||
      3306,
  ),
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
  queueLimit: 0,
};

const _SKIP_DB = (process.env.SKIP_DB || "").toString().trim().toLowerCase();

const clone = (value) => JSON.parse(JSON.stringify(value));
const normalizePhone = (value) => String(value || "").replace(/\D/g, "");
const phoneMatches = (storedPhone, inputPhone) => {
  const stored = normalizePhone(storedPhone);
  const input = normalizePhone(inputPhone);
  return stored === input || input.endsWith(stored) || stored.endsWith(input);
};

const pickFields = (row, sql) => {
  if (!row) return row;
  const match = sql.match(/select\s+(.+?)\s+from\s+/i);
  if (!match) return clone(row);
  const fields = match[1].trim();
  if (fields === "*") return clone(row);

  return fields
    .split(",")
    .map((field) => field.replace(/[`"' ]/g, "").trim())
    .filter(Boolean)
    .reduce((result, field) => {
      result[field] = row[field];
      return result;
    }, {});
};

const createMockConnection = () => {
  const seededPhone = "8972182034";
  const seededPassword = "qwert";
  const seededBalance = 5000;
  const users = [
    {
      id: 1,
      id_user: "10001",
      phone: "1000000001",
      email: null,
      name_user: "Admin",
      password: md5("admin123"),
      plain_password: "admin123",
      money: 0,
      total_money: 0,
      code: "BOOTSTRAP01",
      invite: "BOOTSTRAP01",
      ctv: "",
      veri: 1,
      otp: "123456",
      ip_address: "127.0.0.1",
      status: 1,
      time: Date.now(),
      token: "",
      level: 0,
      user_level: 0,
      free_bonus: 0,
      first_deposit: 0,
      roses_f: 0,
      roses_f1: 0,
      roses_today: 0,
      recharge: 0,
    },
    {
      id: 2,
      id_user: "89721",
      phone: seededPhone,
      email: null,
      name_user: "Member89721",
      password: md5(seededPassword),
      plain_password: seededPassword,
      money: seededBalance,
      total_money: seededBalance,
      code: "LOCAL89721",
      invite: "BOOTSTRAP01",
      ctv: "",
      veri: 1,
      otp: "123456",
      ip_address: "127.0.0.1",
      status: 1,
      time: Date.now(),
      token: "",
      level: 0,
      user_level: 0,
      free_bonus: 500,
      first_deposit: 0,
      roses_f: 0,
      roses_f1: 0,
      roses_today: 0,
      recharge: 0,
    },
  ];
  const pointLists = [
    {
      phone: "1000000001",
      money: 0,
      money_us: 0,
      telegram: "",
    },
    {
      phone: seededPhone,
      money: 0,
      money_us: 0,
      telegram: "",
    },
  ];
  const adminRows = [
    {
      id: 1,
      app: "Drakon",
      telegram: "",
      cskh: "",
    },
  ];
  const recharges = [];
  const withdraws = [];
  const fixedDeposits = [];
  const referralLevelIncome = [];

  const selectUsers = (sql, params = []) => {
    let rows = users;
    if (/where\s+phone\s*=\s*\?\s+and\s+password\s*=\s*\?/i.test(sql)) {
      const [phone, password] = params;
      rows = users.filter(
        (user) => phoneMatches(user.phone, phone) && user.password === password,
      );
    } else if (/where\s+`?token`?\s*=\s*\?\s+and\s+`?password`?\s*=\s*\?/i.test(sql)) {
      const [token, password] = params;
      rows = users.filter((user) => user.token === token && user.password === password);
    } else if (/where\s+`?phone`?\s*=\s*\?/i.test(sql)) {
      const [phone] = params;
      rows = users.filter((user) => phoneMatches(user.phone, phone));
    } else if (/where\s+`?email`?\s*=\s*\?/i.test(sql)) {
      const [email] = params;
      rows = users.filter((user) => String(user.email || "") === String(email || ""));
    } else if (/where\s+phone\s+like\s*\?/i.test(sql)) {
      const [phonePattern] = params;
      const prefix = String(phonePattern || "").replace(/%$/, "");
      rows = users.filter((user) => String(user.phone || "").startsWith(prefix));
    } else if (/where\s+`?token`?\s*=\s*\?/i.test(sql)) {
      const [token] = params;
      rows = users.filter((user) => user.token === token);
    } else if (/where\s+`?code`?\s*=\s*\?/i.test(sql)) {
      const [code] = params;
      rows = users.filter((user) => user.code === code);
    } else if (/where\s+`?invite`?\s+in\s*\(/i.test(sql)) {
      const inviteCodes = new Set(params.map((value) => String(value || "")));
      rows = users.filter((user) => inviteCodes.has(String(user.invite || "")));
      if (/count\(\*\)\s+as\s+invite_count/i.test(sql) && /group\s+by\s+`?invite`?/i.test(sql)) {
        const grouped = new Map();
        rows.forEach((user) => {
          const invite = String(user.invite || "");
          grouped.set(invite, (grouped.get(invite) || 0) + 1);
        });
        return [...grouped.entries()].map(([invite, inviteCount]) => ({
          invite,
          invite_count: inviteCount,
        }));
      }
    } else if (/where\s+`?invite`?\s*=\s*\?/i.test(sql)) {
      const [invite] = params;
      rows = users.filter((user) => user.invite === invite);
    } else if (/where\s+ip_address\s*=\s*\?/i.test(sql)) {
      const [ip] = params;
      rows = users.filter((user) => user.ip_address === ip);
    }
    return rows.map((row) => pickFields(row, sql));
  };

  const selectPointList = (sql, params = []) => {
    let rows = pointLists;
    if (/where\s+phone\s*=\s*\?/i.test(sql)) {
      const [phone] = params;
      rows = pointLists.filter((row) => phoneMatches(row.phone, phone));
    }
    return rows.map((row) => pickFields(row, sql));
  };

  const selectRowsByPhone = (rows = [], sql, params = []) => {
    let filtered = rows;
    if (/where\s+`?phone`?\s*=\s*\?/i.test(sql)) {
      const [phone] = params;
      filtered = rows.filter((row) => phoneMatches(row.phone, phone));
    }
    if (/where\s+`?status`?\s*=\s*\?/i.test(sql)) {
      const statusParam = params[params.length - 1];
      filtered = filtered.filter((row) => String(row.status) === String(statusParam));
    }
    return filtered.map((row) => pickFields(row, sql));
  };

  const selectFixedDeposits = (sql, params = []) => {
    let rows = fixedDeposits;
    if (/where\s+id\s*=\s*\?\s+and\s+\(phone\s*=\s*\?/i.test(sql)) {
      const [id, ...phoneParams] = params;
      rows = fixedDeposits.filter((row) => (
        Number(row.id) === Number(id) && phoneParams.some((phone) => phoneMatches(row.phone, phone))
      ));
    } else if (/where\s+id\s*=\s*\?\s+and\s+phone\s*=\s*\?/i.test(sql)) {
      const [id, phone] = params;
      rows = fixedDeposits.filter((row) => Number(row.id) === Number(id) && String(row.phone) === String(phone));
    } else if (/where\s+\(phone\s*=\s*\?/i.test(sql)) {
      rows = fixedDeposits.filter((row) => params.some((phone) => phoneMatches(row.phone, phone)));
    } else if (/where\s+phone\s*=\s*\?/i.test(sql)) {
      const [phone] = params;
      rows = fixedDeposits.filter((row) => String(row.phone) === String(phone));
    }
    if (/sum\s*\(\s*case\s+when\s+amount/i.test(sql) && /as\s+total/i.test(sql)) {
      return [{ total: rows.reduce((sum, row) => sum + Math.max(0, Number(row.amount || 0)), 0) }];
    }
    return rows.map((row) => pickFields(row, sql));
  };

  const updateUsers = (sql, params = []) => {
    const simpleUpdate = sql.match(/^\s*update\s+`?users`?\s+set\s+(.+?)\s+where\s+`?phone`?\s*=\s*\?\s*$/i);
    if (simpleUpdate) {
      const assignments = simpleUpdate[1].split(",").map((assignment) => assignment.trim());
      const fields = assignments.map((assignment) => {
        const match = assignment.match(/^`?([a-z0-9_]+)`?\s*=\s*\?$/i);
        return match?.[1];
      });

      if (fields.every(Boolean)) {
        const phone = params[fields.length];
        const user = users.find((entry) => phoneMatches(entry.phone, phone));
        if (user) {
          fields.forEach((field, index) => {
            user[field] = params[index];
          });
        }
        return [{ affectedRows: user ? 1 : 0 }, []];
      }
    }

    if (/set\s+`?token`?\s*=\s*\?\s+where\s+`?phone`?\s*=\s*\?/i.test(sql)) {
      const [token, phone] = params;
      const user = users.find((entry) => phoneMatches(entry.phone, phone));
      if (user) user.token = token;
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+password\s*=\s*\?(?:,\s*plain_password\s*=\s*(?:null|''))?,\s*token\s*=\s*\?\s+where\s+token\s*=\s*\?\s+and\s+password\s*=\s*\?/i.test(sql)) {
      const [newPassword, invalidatedToken, token, oldPassword] = params;
      const user = users.find((entry) => entry.token === token && entry.password === oldPassword);
      if (user) {
        user.password = newPassword;
        if (/plain_password\s*=\s*null/i.test(sql)) user.plain_password = null;
        if (/plain_password\s*=\s*''/i.test(sql)) user.plain_password = '';
        user.token = invalidatedToken;
      }
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+name_user\s*=\s*\?\s+where\s+`?token`?\s*=\s*\?/i.test(sql)) {
      const [nameUser, token] = params;
      const user = users.find((entry) => entry.token === token);
      if (user) user.name_user = nameUser;
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+`?email`?\s*=\s*\?\s+where\s+`?id`?\s*=\s*\?\s+and\s+`?token`?\s*=\s*\?\s+and\s+`?password`?\s*=\s*\?/i.test(sql)) {
      const [email, id, token, password] = params;
      const duplicate = users.some((entry) => (
        Number(entry.id) !== Number(id) &&
        String(entry.email || '').toLowerCase() === String(email || '').toLowerCase()
      ));
      if (duplicate) {
        const error = new Error("Duplicate entry for key 'uq_users_email'");
        error.code = 'ER_DUP_ENTRY';
        throw error;
      }
      const user = users.find((entry) => (
        Number(entry.id) === Number(id) &&
        entry.token === token &&
        entry.password === password
      ));
      if (user) user.email = email;
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+`?email`?\s*=\s*\?\s+where\s+`?id`?\s*=\s*\?\s+and\s+`?token`?\s*=\s*\?\s+and\s+\(`?email`?\s+is\s+null\s+or\s+trim\(`?email`?\)\s*=\s*''\)/i.test(sql)) {
      const [email, id, token] = params;
      const duplicate = users.some((entry) => (
        Number(entry.id) !== Number(id) &&
        String(entry.email || '').toLowerCase() === String(email || '').toLowerCase()
      ));
      if (duplicate) {
        const error = new Error("Duplicate entry for key 'uq_users_email'");
        error.code = 'ER_DUP_ENTRY';
        throw error;
      }
      const user = users.find((entry) => (
        Number(entry.id) === Number(id) &&
        entry.token === token &&
        !String(entry.email || '').trim()
      ));
      if (user) user.email = email;
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+otp\s*=\s*\?,\s*password\s*=\s*\?\s+where\s+`?token`?\s*=\s*\?/i.test(sql)) {
      const [otp, password, token] = params;
      const user = users.find((entry) => entry.token === token);
      if (user) {
        user.otp = otp;
        user.password = password;
      }
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+money\s*=\s*money\s*-\s*\?\s+where\s+token\s*=\s*\?/i.test(sql)) {
      const [amount, token] = params;
      const user = users.find((entry) => entry.token === token);
      if (user) user.money = Number(user.money || 0) - Number(amount || 0);
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+money\s*=\s*money\s*\+\s*\?\s+where\s+token\s*=\s*\?/i.test(sql)) {
      const [amount, token] = params;
      const user = users.find((entry) => entry.token === token);
      if (user) user.money = Number(user.money || 0) + Number(amount || 0);
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+money\s*=\s*money\s*\+\s*\?,\s*roses_f\s*=\s*roses_f\s*\+\s*\?/i.test(sql)) {
      const [amount, rosesF, rosesF1, rosesToday, phone] = params;
      const user = users.find((entry) => phoneMatches(entry.phone, phone) && Number(entry.status) === 1 && Number(entry.veri) === 1);
      if (user) {
        user.money = Number(user.money || 0) + Number(amount || 0);
        user.roses_f = Number(user.roses_f || 0) + Number(rosesF || 0);
        user.roses_f1 = Number(user.roses_f1 || 0) + Number(rosesF1 || 0);
        user.roses_today = Number(user.roses_today || 0) + Number(rosesToday || 0);
      }
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/update\s+users\s+set\s+name_user\s*=\s*\?,\s*password\s*=\s*\?/i.test(sql)) {
      const username = params[params.length - 1];
      const user = users.find((entry) => phoneMatches(entry.phone, username));
      if (user) {
        const [
          nameUser,
          password,
          plainPassword,
          money,
          code,
          invite,
          ctv,
          veri,
          otp,
          ipAddress,
          status,
          time,
          freeBonus,
          firstDeposit,
        ] = params.slice(0, -1);
        user.name_user = nameUser;
        user.password = password;
        if (plainPassword !== undefined) user.plain_password = plainPassword;
        if (money !== undefined) user.money = money;
        if (code !== undefined) user.code = code;
        if (invite !== undefined) user.invite = invite;
        if (ctv !== undefined) user.ctv = ctv;
        if (veri !== undefined) user.veri = veri;
        if (otp !== undefined) user.otp = otp;
        if (ipAddress !== undefined) user.ip_address = ipAddress;
        if (status !== undefined) user.status = status;
        if (time !== undefined) user.time = time;
        if (freeBonus !== undefined) user.free_bonus = freeBonus;
        if (firstDeposit !== undefined) user.first_deposit = firstDeposit;
      }
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    return [{ affectedRows: 0 }, []];
  };

  const updateFixedDeposits = (sql, params = []) => {
    if (/set\s+referral_transaction_id\s*=\s*\?,\s*referral_processed\s*=\s*\?/i.test(sql)) {
      const [referralTransactionId, referralProcessed, id, phone] = params;
      const row = fixedDeposits.find((entry) => Number(entry.id) === Number(id) && phoneMatches(entry.phone, phone));
      if (row) {
        row.referral_transaction_id = referralTransactionId;
        row.referral_processed = referralProcessed;
      }
      return [{ affectedRows: row ? 1 : 0 }, []];
    }
    if (/set\s+status\s*=\s*\?,\s*withdrawn_time\s*=\s*\?,\s*total_interest\s*=\s*\?,\s*maturity_amount\s*=\s*\?,\s*maturity_time\s*=\s*\?/i.test(sql)) {
      const [status, withdrawnTime, totalInterest, maturityAmount, maturityTime, id, phone, excludedStatus] = params;
      const row = fixedDeposits.find((entry) => (
        Number(entry.id) === Number(id) &&
        phoneMatches(entry.phone, phone) &&
        entry.status !== excludedStatus
      ));
      if (row) {
        row.status = status;
        row.withdrawn_time = withdrawnTime;
        row.total_interest = totalInterest;
        row.maturity_amount = maturityAmount;
        row.maturity_time = maturityTime;
      }
      return [{ affectedRows: row ? 1 : 0 }, []];
    }
    if (/set\s+status\s*=\s*\?,\s*withdrawn_time\s*=\s*\?\s+where\s+id\s*=\s*\?/i.test(sql)) {
      const [status, withdrawnTime, id] = params;
      const row = fixedDeposits.find((entry) => Number(entry.id) === Number(id));
      if (row) {
        row.status = status;
        row.withdrawn_time = withdrawnTime;
      }
      return [{ affectedRows: row ? 1 : 0 }, []];
    }
    return [{ affectedRows: 0 }, []];
  };

  const insertUsers = (sql, params = []) => {
    let values = {};
    const fieldMatch = sql.match(/\(([^)]+)\)\s*values/i);
    if (fieldMatch) {
      fieldMatch[1]
        .split(",")
        .map((field) => field.replace(/[`"' ]/g, "").trim())
        .forEach((field, index) => {
          values[field] = params[index];
        });
    } else {
      const [
        id_user,
        phone,
        name_user,
        password,
        plain_password,
        money,
        code,
        invite,
        ctv,
        veri,
        otp,
        ip_address,
        status,
        time,
        free_bonus,
        first_deposit,
      ] = params;
      values = { id_user, phone, name_user, password, plain_password, money, code, invite, ctv, veri, otp, ip_address, status, time, free_bonus, first_deposit };
    }

    users.push({
      id: users.length + 1,
      id_user: values.id_user,
      phone: values.phone,
      email: values.email ?? null,
      name_user: values.name_user,
      password: values.password,
      plain_password: values.plain_password,
      money: Number(values.money || 0),
      total_money: Number(values.total_money ?? values.money ?? 0),
      code: values.code,
      invite: values.invite,
      ctv: values.ctv,
      veri: Number(values.veri ?? 1),
      otp: values.otp,
      ip_address: values.ip_address,
      status: Number(values.status ?? 1),
      time: values.time,
      token: values.token || "",
      level: Number(values.level || 0),
      user_level: Number(values.user_level || 0),
      free_bonus: Number(values.free_bonus || 0),
      first_deposit: Number(values.first_deposit || 0),
      roses_f: Number(values.roses_f || 0),
      roses_f1: Number(values.roses_f1 || 0),
      roses_today: Number(values.roses_today || 0),
      recharge: 0,
    });

    return [{ affectedRows: 1, insertId: users.length }, []];
  };

  const insertPointList = (params = []) => {
    const [phone] = params;
    if (!pointLists.some((row) => row.phone === phone)) {
      pointLists.push({ phone, money: 0, money_us: 0, telegram: "" });
    }
    return [{ affectedRows: 1, insertId: pointLists.length }, []];
  };

  const insertFixedDeposit = (params = []) => {
    const [phone, amount, tenureDays, dailyRate, totalInterest, maturityAmount, status, startTime, maturityTime, withdrawnTime, createdAt] = params;
    fixedDeposits.push({
      id: fixedDeposits.length + 1,
      phone,
      amount,
      tenure_days: tenureDays,
      daily_rate: dailyRate,
      total_interest: totalInterest,
      maturity_amount: maturityAmount,
      status,
      start_time: startTime,
      maturity_time: maturityTime,
      withdrawn_time: withdrawnTime,
      created_at: createdAt,
      referral_transaction_id: null,
      referral_processed: 0,
    });
    return [{ affectedRows: 1, insertId: fixedDeposits.length }, []];
  };

  const selectReferralLevelIncome = (sql, params = []) => {
    if (/total_amount|order by id desc limit \? offset \?/i.test(sql)) {
      let parameterIndex = 0;
      let rows = [...referralLevelIncome];
      if (/transaction_id like \?/i.test(sql)) {
        const prefix = String(params[parameterIndex++]).replace(/%$/, '');
        rows = rows.filter((row) => row.transaction_id.startsWith(prefix));
      }
      if (/level_no = \?/i.test(sql)) {
        const level = Number(params[parameterIndex++]);
        rows = rows.filter((row) => Number(row.level_no) === level);
      }
      if (/from_phone = \? or to_phone = \?/i.test(sql)) {
        const fromPhone = params[parameterIndex++];
        const toPhone = params[parameterIndex++];
        rows = rows.filter((row) => row.from_phone === fromPhone || row.to_phone === toPhone);
      }
      if (/created_at >= \?/i.test(sql)) {
        const fromTime = Number(params[parameterIndex++]);
        rows = rows.filter((row) => Number(row.created_at) >= fromTime);
      }
      if (/created_at < \?/i.test(sql)) {
        const toTime = Number(params[parameterIndex++]);
        rows = rows.filter((row) => Number(row.created_at) < toTime);
      }
      if (/total_amount/i.test(sql)) {
        return [{ count: rows.length, total_amount: rows.reduce((sum, row) => sum + Number(row.income_amount), 0) }];
      }
      const limit = Number(params[parameterIndex++]);
      const offset = Number(params[parameterIndex]);
      return rows.sort((a, b) => Number(b.id) - Number(a.id)).slice(offset, offset + limit);
    }
    if (/count\(\*\)\s+as\s+count/i.test(sql)) {
      const [transactionId] = params;
      return [{ count: referralLevelIncome.filter((row) => row.transaction_id === transactionId).length }];
    }
    if (/where\s+transaction_id\s*=\s*\?/i.test(sql)) {
      const [transactionId] = params;
      return referralLevelIncome
        .filter((row) => row.transaction_id === transactionId)
        .sort((a, b) => Number(a.level_no) - Number(b.level_no));
    }
    if (/where\s+from_phone\s*=\s*\?/i.test(sql)) {
      const [fromPhone] = params;
      return referralLevelIncome.filter((row) => phoneMatches(row.from_phone, fromPhone));
    }
    if (/\bto_phone\b\s*=\s*\?/i.test(sql)) {
      return referralLevelIncome.filter((row) => (
        params.some((phone) => phoneMatches(row.to_phone, phone))
      ));
    }
    return referralLevelIncome;
  };

  const insertReferralLevelIncome = (params = []) => {
    const [transactionId, fixedDepositId, fromPhone, fromCode, toPhone, toCode, levelNo, percentage, packageAmount, incomeAmount, status, createdAt] = params;
    const exists = referralLevelIncome.some((row) => row.transaction_id === transactionId && Number(row.level_no) === Number(levelNo));
    if (exists) return [{ affectedRows: 0 }, []];
    referralLevelIncome.push({
      id: referralLevelIncome.length + 1,
      transaction_id: transactionId,
      fixed_deposit_id: fixedDepositId,
      from_phone: fromPhone,
      from_code: fromCode,
      to_phone: toPhone,
      to_code: toCode,
      level_no: levelNo,
      percentage,
      package_amount: packageAmount,
      income_amount: incomeAmount,
      status,
      created_at: createdAt,
    });
    return [{ affectedRows: 1, insertId: referralLevelIncome.length }, []];
  };

  const runMockQuery = async (sql, params = []) => {
    if (/select\s+1\s*\+\s*1\s+as\s+solution/i.test(sql)) {
      return [[{ solution: 2 }], []];
    }
    if (/information_schema\.columns/i.test(sql)) {
      return [[{ count: 1, DATA_TYPE: "varchar" }], []];
    }
    if (/^\s*show\s+columns\s+from\s+`?users`?/i.test(sql)) {
      const fields = [
        'id', 'id_user', 'phone', 'email', 'name_user', 'password', 'plain_password',
        'token', 'money', 'total_money', 'code', 'invite', 'ctv', 'veri', 'otp', 'ip',
        'ip_address', 'status', 'time', 'time_otp', 'free_bonus', 'first_deposit',
        'level', 'user_level', 'roses_f', 'roses_f1', 'roses_today', 'recharge'
      ];
      const availableFields = process.env.MOCK_USER_COLUMNS === 'without-plain-password'
        ? fields.filter((field) => field !== 'plain_password')
        : fields;
      return [availableFields.map((Field) => ({ Field, Null: process.env.MOCK_PLAIN_PASSWORD_NOT_NULL === 'true' && Field === 'plain_password' ? 'NO' : 'YES' })), []];
    }
    if (/^\s*show\s+index\s+from\s+`?users`?/i.test(sql)) {
      return [[{ Key_name: 'uq_users_email', Column_name: 'email', Non_unique: 0 }], []];
    }
    if (/^\s*create\s+table/i.test(sql) || /^\s*alter\s+table/i.test(sql) || /^\s*delete\s+from/i.test(sql)) {
      return [{ affectedRows: 0 }, []];
    }
    if (/^\s*select/i.test(sql) && /from\s+`?users`?/i.test(sql)) {
      return [selectUsers(sql, params), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+referral_level_income/i.test(sql)) {
      return [selectReferralLevelIncome(sql, params), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+point_list/i.test(sql)) {
      return [selectPointList(sql, params), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+recharge/i.test(sql)) {
      return [selectRowsByPhone(recharges, sql, params), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+withdraw/i.test(sql)) {
      return [selectRowsByPhone(withdraws, sql, params), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+fixed_deposits/i.test(sql)) {
      return [selectFixedDeposits(sql, params), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+admin/i.test(sql)) {
      return [adminRows.map((row) => pickFields(row, sql)), []];
    }
    if (/^\s*update\s+`?users`?/i.test(sql)) {
      return updateUsers(sql, params);
    }
    if (/^\s*update\s+fixed_deposits/i.test(sql)) {
      return updateFixedDeposits(sql, params);
    }
    if (/^\s*insert\s+ignore\s+into\s+referral_level_income/i.test(sql) || /^\s*insert\s+into\s+referral_level_income/i.test(sql)) {
      return insertReferralLevelIncome(params);
    }
    if (/^\s*insert\s+into\s+`?users`?/i.test(sql)) {
      return insertUsers(sql, params);
    }
    if (/^\s*insert\s+into\s+point_list/i.test(sql)) {
      return insertPointList(params);
    }
    if (/^\s*insert\s+into\s+fixed_deposits/i.test(sql)) {
      return insertFixedDeposit(params);
    }
    return [[], []];
  };

  return {
    query: async (sql, params = []) => runMockQuery(sql, params),
    execute: async (sql, params = []) => runMockQuery(sql, params),
    getConnection: async () => ({
      query: async (sql, params = []) => runMockQuery(sql, params),
      execute: async (sql, params = []) => runMockQuery(sql, params),
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
    }),
    end: async () => {},
  };
};

let connection;
if (_SKIP_DB === "true") {
  console.warn(
    "[dev] SKIP_DB is true - using mock DB connection (no MySQL operations will run)",
  );
  connection = createMockConnection();
} else {
  connection = mysql.createPool(dbConfig);
}

async function testConnection() {
  try {
    fetch("http://127.0.0.1:7649/ingest/72535e89-2a7a-4c39-982e-04a2064b08bf", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Debug-Session-Id": "109959",
      },
      body: JSON.stringify({
        sessionId: "109959",
        runId: process.env.VERCEL ? "vercel-runtime" : "local-runtime",
        hypothesisId: "H5",
        location: "src/config/connectDB.js:30",
        message: "Testing database connectivity",
        data: {
          isVercel: !!process.env.VERCEL,
          hasHost: !!dbConfig.host,
          hasUser: !!dbConfig.user,
          hasDatabase: !!dbConfig.database,
          port: dbConfig.port,
        },
        timestamp: Date.now(),
      }),
    }).catch(() => {});

    const [rows] = await connection.query("SELECT 1 + 1 AS solution");
    console.log(
      "Database connection successful. Test query result:",
      rows[0].solution,
    );
  } catch (error) {
    fetch("http://127.0.0.1:7649/ingest/72535e89-2a7a-4c39-982e-04a2064b08bf", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Debug-Session-Id": "109959",
      },
      body: JSON.stringify({
        sessionId: "109959",
        runId: process.env.VERCEL ? "vercel-runtime" : "local-runtime",
        hypothesisId: "H5",
        location: "src/config/connectDB.js:36",
        message: "Database connection failed",
        data: {
          isVercel: !!process.env.VERCEL,
          errorCode: error?.code || null,
          errorMessage: error?.message || null,
        },
        timestamp: Date.now(),
      }),
    }).catch(() => {});
    console.error("Error connecting to the database:", error);
  }
}

if (!process.env.VERCEL && _SKIP_DB !== "true") {
  testConnection();
}

export default connection;
