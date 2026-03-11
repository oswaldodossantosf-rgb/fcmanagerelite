import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const db = new Database("fc_manager.db");

// Initialize Database Schema
db.exec(`
  CREATE TABLE IF NOT EXISTS careers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    club_name TEXT NOT NULL,
    current_season TEXT NOT NULL,
    language TEXT DEFAULT 'en',
    primary_color TEXT DEFAULT '#10b981',
    secondary_color TEXT DEFAULT '#06b6d4',
    logo_url TEXT,
    initial_budget REAL DEFAULT 0,
    current_budget REAL DEFAULT 0,
    wage_bill REAL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER,
    name TEXT NOT NULL,
    age INTEGER,
    nationality TEXT,
    positions TEXT,
    ovr INTEGER,
    potential INTEGER,
    club_name TEXT,
    value REAL,
    salary REAL,
    status TEXT DEFAULT 'Rotation',
    is_former INTEGER DEFAULT 0,
    FOREIGN KEY (career_id) REFERENCES careers(id)
  );

  CREATE TABLE IF NOT EXISTS player_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER,
    season TEXT,
    competition_type TEXT, -- 'league', 'cup', 'europe'
    matches INTEGER DEFAULT 0,
    goals INTEGER DEFAULT 0,
    assists INTEGER DEFAULT 0,
    FOREIGN KEY (player_id) REFERENCES players(id)
  );

  CREATE TABLE IF NOT EXISTS player_ovr_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER,
    season TEXT,
    ovr INTEGER,
    FOREIGN KEY (player_id) REFERENCES players(id)
  );

  CREATE TABLE IF NOT EXISTS competitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- 'league', 'cup', 'europe'
    bench_size INTEGER DEFAULT 7,
    cup_stages TEXT,
    FOREIGN KEY (career_id) REFERENCES careers(id)
  );

  CREATE TABLE IF NOT EXISTS matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER,
    competition_id INTEGER,
    season TEXT,
    matchday INTEGER,
    home_team TEXT,
    away_team TEXT,
    home_score INTEGER,
    away_score INTEGER,
    played INTEGER DEFAULT 0,
    league_position INTEGER,
    FOREIGN KEY (career_id) REFERENCES careers(id),
    FOREIGN KEY (competition_id) REFERENCES competitions(id)
  );

  CREATE TABLE IF NOT EXISTS match_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id INTEGER,
    player_id INTEGER,
    type TEXT, -- 'goal', 'assist'
    FOREIGN KEY (match_id) REFERENCES matches(id),
    FOREIGN KEY (player_id) REFERENCES players(id)
  );

  CREATE TABLE IF NOT EXISTS transfers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER,
    player_name TEXT,
    type TEXT,
    from_club TEXT,
    to_club TEXT,
    fee REAL,
    season TEXT,
    date TEXT,
    FOREIGN KEY (career_id) REFERENCES careers(id)
  );

  CREATE TABLE IF NOT EXISTS monthly_finances (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER,
    month TEXT NOT NULL,
    transfer_spending REAL DEFAULT 0,
    transfer_income REAL DEFAULT 0,
    bonuses REAL DEFAULT 0,
    competition_revenue REAL DEFAULT 0,
    sponsorship REAL DEFAULT 0,
    budget_after_month REAL DEFAULT 0,
    FOREIGN KEY (career_id) REFERENCES careers(id)
  );

  CREATE TABLE IF NOT EXISTS academy_players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER,
    name TEXT NOT NULL,
    age INTEGER,
    position TEXT,
    ovr INTEGER,
    potential INTEGER,
    status TEXT DEFAULT 'Academy',
    FOREIGN KEY (career_id) REFERENCES careers(id)
  );

  CREATE TABLE IF NOT EXISTS staff (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER,
    role TEXT,
    name TEXT,
    attack_rating INTEGER DEFAULT 0,
    defense_rating INTEGER DEFAULT 0,
    tactical_rating INTEGER DEFAULT 0,
    salary REAL DEFAULT 0,
    FOREIGN KEY (career_id) REFERENCES careers(id)
  );

  CREATE TABLE IF NOT EXISTS academy_players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER,
    name TEXT NOT NULL,
    age INTEGER,
    position TEXT,
    ovr INTEGER,
    potential_min INTEGER,
    potential_max INTEGER,
    nationality TEXT,
    status TEXT DEFAULT 'Academy',
    FOREIGN KEY (career_id) REFERENCES careers(id)
  );

  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER,
    season_year TEXT,
    club_name TEXT,
    league_pos INTEGER,
    wins INTEGER,
    points INTEGER,
    top_scorer TEXT,
    best_player TEXT,
    trophies_won TEXT,
    finals_played TEXT,
    notable_transfers TEXT,
    FOREIGN KEY (career_id) REFERENCES careers(id)
  );

  CREATE TABLE IF NOT EXISTS clubs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    league TEXT,
    budget REAL DEFAULT 0,
    primary_color TEXT,
    secondary_color TEXT
  );

  CREATE TABLE IF NOT EXISTS objectives (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER,
    title TEXT NOT NULL,
    competition TEXT,
    target TEXT,
    status TEXT DEFAULT 'Not Started',
    FOREIGN KEY (career_id) REFERENCES careers(id)
  );

  CREATE TABLE IF NOT EXISTS tactics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER,
    name TEXT, -- 'Main', 'Offensive', 'Defensive'
    formation TEXT DEFAULT '4-3-3',
    mentality TEXT DEFAULT 'Balanced',
    build_up_speed TEXT DEFAULT 'Balanced',
    attacking_style TEXT DEFAULT 'Balanced',
    tempo TEXT DEFAULT 'Balanced',
    width TEXT DEFAULT 'Balanced',
    pressing TEXT DEFAULT 'Balanced',
    defensive_line TEXT DEFAULT 'Balanced',
    bench_size INTEGER DEFAULT 7,
    is_active INTEGER DEFAULT 0,
    FOREIGN KEY (career_id) REFERENCES careers(id)
  );

  CREATE TABLE IF NOT EXISTS global_players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    age INTEGER,
    nationality TEXT,
    positions TEXT,
    ovr INTEGER,
    potential INTEGER,
    club_name TEXT,
    value REAL,
    salary REAL
  );

  CREATE TABLE IF NOT EXISTS tactic_players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tactic_id INTEGER,
    player_id INTEGER,
    position_key TEXT,
    is_starting INTEGER DEFAULT 1,
    FOREIGN KEY (tactic_id) REFERENCES tactics(id),
    FOREIGN KEY (player_id) REFERENCES players(id)
  );
`);

// Migration: Add player_name if missing (for existing databases)
try {
  db.exec("ALTER TABLE careers ADD COLUMN is_active INTEGER DEFAULT 0");
  // Set the first career as active if none are
  const activeCount = db.prepare("SELECT COUNT(*) as count FROM careers WHERE is_active = 1").get() as { count: number };
  if (activeCount.count === 0) {
    db.prepare("UPDATE careers SET is_active = 1 WHERE id = (SELECT id FROM careers LIMIT 1)").run();
  }
} catch (e) {}

try {
  db.exec("ALTER TABLE transfers ADD COLUMN player_name TEXT");
} catch (e) {}

try {
  db.exec("ALTER TABLE history ADD COLUMN trophies_won TEXT");
  db.exec("ALTER TABLE history ADD COLUMN finals_played TEXT");
  db.exec("ALTER TABLE history ADD COLUMN notable_transfers TEXT");
} catch (e) {}

try {
  db.exec("ALTER TABLE objectives ADD COLUMN competition TEXT");
  db.exec("ALTER TABLE objectives ADD COLUMN target TEXT");
  db.exec("ALTER TABLE objectives ADD COLUMN status TEXT DEFAULT 'Not Started'");
} catch (e) {}

try {
  db.exec("ALTER TABLE competitions ADD COLUMN cup_stages TEXT");
} catch (e) {}

// Seed initial career if empty
const careerCount = db.prepare("SELECT COUNT(*) as count FROM careers").get() as { count: number };
if (careerCount.count === 0) {
  const careerId = db.prepare(`
    INSERT INTO careers (name, club_name, current_season, primary_color, secondary_color, current_budget) 
    VALUES (?, ?, ?, ?, ?, ?)
  `).run("My Career", "Hannover 96", "2024/2025", "#d71920", "#008d3f", 15000000).lastInsertRowid;
  
  // Create default tactics
  const defaultTactics = [
    { name: 'Main', formation: '4-3-3', is_active: 1 },
    { name: 'Offensive', formation: '4-2-3-1', is_active: 0 },
    { name: 'Defensive', formation: '4-4-2', is_active: 0 }
  ];
  
  defaultTactics.forEach(t => {
    db.prepare("INSERT INTO tactics (career_id, name, formation, is_active) VALUES (?, ?, ?, ?)").run(careerId, t.name, t.formation, t.is_active);
  });

  // Seed some players
  const players = [
    { name: "Ron-Robert Zieler", age: 35, pos: "GK", ovr: 72 },
    { name: "Marcel Halstenberg", age: 32, pos: "CB", ovr: 75 },
    { name: "Phil Neumann", age: 26, pos: "CB", ovr: 71 },
    { name: "Bright Arrey-Mbi", age: 21, pos: "CB", ovr: 68 },
    { name: "Sei Muroya", age: 29, pos: "RB", ovr: 70 },
    { name: "Fabian Kunze", age: 25, pos: "CDM", ovr: 69 },
    { name: "Enzo Leopold", age: 23, pos: "CM", ovr: 67 },
    { name: "Louis Schaub", age: 29, pos: "CAM", ovr: 71 },
    { name: "Cedric Teuchert", age: 27, pos: "ST", ovr: 72 },
    { name: "Havard Nielsen", age: 30, pos: "ST", ovr: 69 },
    { name: "Nicolo Tresoldi", age: 19, pos: "ST", ovr: 66 },
  ];

  players.forEach(p => {
    db.prepare(`
      INSERT INTO players (career_id, name, age, positions, ovr, potential, club_name, status, value, salary) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(careerId, p.name, p.age, p.pos, p.ovr, p.ovr + 5, "Hannover 96", "Starter", 2500000, 15000);
  });

  // Seed Staff
  const staff = [
    { name: "Thomas Schaaf", role: "Assistant Manager", att: 75, def: 70, tac: 80, sal: 5000 },
    { name: "Gerald Asamoah", role: "First Team Coach", att: 85, def: 60, tac: 65, sal: 3500 },
  ];
  staff.forEach(s => {
    db.prepare("INSERT INTO staff (career_id, name, role, attack_rating, defense_rating, tactical_rating, salary) VALUES (?, ?, ?, ?, ?, ?, ?)").run(careerId, s.name, s.role, s.att, s.def, s.tac, s.sal);
  });

  // Seed Academy
  const academy = [
    { name: "Lukas Meyer", age: 16, pos: "ST", ovr: 58, pmin: 78, pmax: 92, nat: "Germany" },
    { name: "Jan Schmidt", age: 15, pos: "CAM", ovr: 54, pmin: 75, pmax: 88, nat: "Germany" },
  ];
  academy.forEach(a => {
    db.prepare("INSERT INTO academy_players (career_id, name, age, position, ovr, potential_min, potential_max, nationality) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(careerId, a.name, a.age, a.pos, a.ovr, a.pmin, a.pmax, a.nat);
  });

  // Seed History
  db.prepare("INSERT INTO history (career_id, season_year, club_name, league_pos, wins, points, top_scorer, best_player) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(careerId, "2023/2024", "Hannover 96", 6, 15, 52, "Cedric Teuchert", "Marcel Halstenberg");

  // Seed Former Players
  const formerPlayers = [
    { name: "Lars Stindl", age: 35, pos: "CAM", ovr: 78, nat: "Germany", last: "2022/2023" },
    { name: "Genki Haraguchi", age: 32, pos: "CM", ovr: 74, nat: "Japan", last: "2021/2022" },
    { name: "Marvin Ducksch", age: 30, pos: "ST", ovr: 77, nat: "Germany", last: "2020/2021" },
  ];

  formerPlayers.forEach(p => {
    const pId = db.prepare(`
      INSERT INTO players (career_id, name, age, positions, ovr, potential, club_name, status, value, salary, is_former) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(careerId, p.name, p.age, p.pos, p.ovr, p.ovr, "Hannover 96", "Former", 0, 0, 1).lastInsertRowid;

    db.prepare("INSERT INTO player_stats (player_id, season, competition_type, matches, goals, assists) VALUES (?, ?, ?, ?, ?, ?)").run(pId, p.last, 'league', 34, 12, 8);
    db.prepare("INSERT INTO player_stats (player_id, season, competition_type, matches, goals, assists) VALUES (?, ?, ?, ?, ?, ?)").run(pId, p.last, 'cup', 4, 2, 1);
  });

  // Seed Clubs
  const clubs = [
    { name: "Hannover 96", league: "2. Bundesliga", budget: 15000000 },
    { name: "Hamburger SV", league: "2. Bundesliga", budget: 25000000 },
    { name: "Schalke 04", league: "2. Bundesliga", budget: 20000000 },
  ];
  clubs.forEach(c => {
    db.prepare("INSERT INTO clubs (name, league, budget) VALUES (?, ?, ?)").run(c.name, c.league, c.budget);
  });

  // Seed Objectives
  const objectives = [
    { title: "Promote 2 Youth Players", cat: "Youth", prio: "High", prog: 50 },
    { title: "Reach Cup Quarter Finals", cat: "Success", prio: "Medium", prog: 0 },
    { title: "Reduce Wage Bill by 10%", cat: "Financial", prio: "Critical", prog: 20 },
  ];
  objectives.forEach(o => {
    db.prepare("INSERT INTO objectives (career_id, title, category, priority, progress) VALUES (?, ?, ?, ?, ?)").run(careerId, o.title, o.cat, o.prio, o.prog);
  });
}

// Seed global database if empty
const globalPlayerCount = db.prepare("SELECT COUNT(*) as count FROM global_players").get() as { count: number };
if (globalPlayerCount.count === 0) {
  const globalPlayers = [
    { name: "Erling Haaland", age: 23, pos: "ST", ovr: 91, nat: "Norway", club: "Manchester City", val: 180000000, sal: 350000 },
    { name: "Kylian Mbappé", age: 25, pos: "ST, LW", ovr: 91, nat: "France", club: "Real Madrid", val: 180000000, sal: 400000 },
    { name: "Kevin De Bruyne", age: 32, pos: "CM, CAM", ovr: 91, nat: "Belgium", club: "Manchester City", val: 100000000, sal: 300000 },
    { name: "Jude Bellingham", age: 20, pos: "CM, CAM", ovr: 87, nat: "England", club: "Real Madrid", val: 150000000, sal: 200000 },
    { name: "Vinícius Júnior", age: 23, pos: "LW", ovr: 89, nat: "Brazil", club: "Real Madrid", val: 150000000, sal: 250000 },
    { name: "Mohamed Salah", age: 31, pos: "RW", ovr: 89, nat: "Egypt", club: "Liverpool", val: 90000000, sal: 300000 },
    { name: "Harry Kane", age: 30, pos: "ST", ovr: 90, nat: "England", club: "Bayern Munich", val: 110000000, sal: 320000 },
    { name: "Rodri", age: 27, pos: "CDM", ovr: 89, nat: "Spain", club: "Manchester City", val: 110000000, sal: 250000 },
    { name: "Alisson", age: 31, pos: "GK", ovr: 89, nat: "Brazil", club: "Liverpool", val: 60000000, sal: 200000 },
    { name: "Ruben Dias", age: 26, pos: "CB", ovr: 89, nat: "Portugal", club: "Manchester City", val: 80000000, sal: 220000 },
    { name: "Bukayo Saka", age: 22, pos: "RW", ovr: 86, nat: "England", club: "Arsenal", val: 120000000, sal: 180000 },
    { name: "Martin Ødegaard", age: 25, pos: "CAM", ovr: 87, nat: "Norway", club: "Arsenal", val: 90000000, sal: 200000 },
    { name: "Florian Wirtz", age: 20, pos: "CAM, LW", ovr: 85, nat: "Germany", club: "Bayer Leverkusen", val: 100000000, sal: 120000 },
    { name: "Jamal Musiala", age: 21, pos: "CAM, LW", ovr: 86, nat: "Germany", club: "Bayern Munich", val: 110000000, sal: 130000 },
    { name: "Rafael Leão", age: 24, pos: "LW", ovr: 86, nat: "Portugal", club: "AC Milan", val: 90000000, sal: 150000 },
    { name: "Lautaro Martínez", age: 26, pos: "ST", ovr: 87, nat: "Argentina", club: "Inter Milan", val: 100000000, sal: 180000 },
    { name: "Pedri", age: 21, pos: "CM", ovr: 86, nat: "Spain", club: "FC Barcelona", val: 90000000, sal: 120000 },
    { name: "Gavi", age: 19, pos: "CM", ovr: 83, nat: "Spain", club: "FC Barcelona", val: 90000000, sal: 100000 },
    { name: "Bruno Fernandes", age: 29, pos: "CAM", ovr: 88, nat: "Portugal", club: "Manchester United", val: 75000000, sal: 240000 },
    { name: "Marcus Rashford", age: 26, pos: "LW, ST", ovr: 85, nat: "England", club: "Manchester United", val: 75000000, sal: 220000 },
    { name: "Son Heung-min", age: 31, pos: "LW, ST", ovr: 87, nat: "South Korea", club: "Tottenham", val: 50000000, sal: 200000 },
    { name: "James Maddison", age: 27, pos: "CAM", ovr: 84, nat: "England", club: "Tottenham", val: 60000000, sal: 170000 },
    { name: "Declan Rice", age: 25, pos: "CDM, CM", ovr: 85, nat: "England", club: "Arsenal", val: 110000000, sal: 200000 },
    { name: "William Saliba", age: 23, pos: "CB", ovr: 83, nat: "France", club: "Arsenal", val: 80000000, sal: 150000 },
    { name: "Theo Hernández", age: 26, pos: "LB", ovr: 85, nat: "France", club: "AC Milan", val: 60000000, sal: 160000 },
    { name: "Federico Valverde", age: 25, pos: "CM, RW", ovr: 88, nat: "Uruguay", club: "Real Madrid", val: 100000000, sal: 220000 },
    { name: "Aurélien Tchouaméni", age: 24, pos: "CDM, CM", ovr: 84, nat: "France", club: "Real Madrid", val: 90000000, sal: 180000 },
    { name: "Eduardo Camavinga", age: 21, pos: "CM, CDM, LB", ovr: 82, nat: "France", club: "Real Madrid", val: 90000000, sal: 150000 },
    { name: "Victor Osimhen", age: 25, pos: "ST", ovr: 88, nat: "Nigeria", club: "Napoli", val: 110000000, sal: 200000 },
    { name: "Khvicha Kvaratskhelia", age: 23, pos: "LW", ovr: 86, nat: "Georgia", club: "Napoli", val: 80000000, sal: 120000 },
    { name: "Antoine Griezmann", age: 32, pos: "ST, CAM", ovr: 88, nat: "France", club: "Atletico Madrid", val: 25000000, sal: 240000 },
    { name: "Jan Oblak", age: 31, pos: "GK", ovr: 88, nat: "Slovenia", club: "Atletico Madrid", val: 35000000, sal: 200000 },
    { name: "Joshua Kimmich", age: 29, pos: "CDM, RB", ovr: 88, nat: "Germany", club: "Bayern Munich", val: 75000000, sal: 250000 },
    { name: "Leroy Sané", age: 28, pos: "RW, LW", ovr: 84, nat: "Germany", club: "Bayern Munich", val: 70000000, sal: 220000 },
    { name: "Alphonso Davies", age: 23, pos: "LB, LM", ovr: 83, nat: "Canada", club: "Bayern Munich", val: 70000000, sal: 150000 },
    { name: "Matthijs de Ligt", age: 24, pos: "CB", ovr: 86, nat: "Netherlands", club: "Bayern Munich", val: 65000000, sal: 200000 },
    { name: "Frenkie de Jong", age: 26, pos: "CM", ovr: 87, nat: "Netherlands", club: "FC Barcelona", val: 80000000, sal: 250000 },
    { name: "Robert Lewandowski", age: 35, pos: "ST", ovr: 90, nat: "Poland", club: "FC Barcelona", val: 20000000, sal: 300000 },
    { name: "Ronald Araújo", age: 25, pos: "CB", ovr: 86, nat: "Uruguay", club: "FC Barcelona", val: 70000000, sal: 180000 },
    { name: "Marc-André ter Stegen", age: 31, pos: "GK", ovr: 89, nat: "Germany", club: "FC Barcelona", val: 35000000, sal: 200000 },
  ];

  const insertGlobal = db.prepare(`
    INSERT INTO global_players (name, age, nationality, positions, ovr, potential, club_name, value, salary)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  globalPlayers.forEach(p => {
    insertGlobal.run(p.name, p.age, p.nat, p.pos, p.ovr, p.ovr + 4, p.club, p.val, p.sal);
  });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/career/active", (req, res) => {
    const career = db.prepare("SELECT * FROM careers WHERE is_active = 1 LIMIT 1").get();
    res.json(career || null);
  });

  app.get("/api/careers", (req, res) => {
    const careers = db.prepare("SELECT * FROM careers").all();
    res.json(careers);
  });

  app.post("/api/careers", (req, res) => {
    const { name, club_name, current_season } = req.body;
    const result = db.prepare(`
      INSERT INTO careers (name, club_name, current_season, primary_color, secondary_color, current_budget, is_active) 
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(name, club_name, current_season, "#10b981", "#06b6d4", 10000000, 0);
    res.json({ id: result.lastInsertRowid });
  });

  app.post("/api/careers/:id/load", (req, res) => {
    db.prepare("UPDATE careers SET is_active = 0").run();
    db.prepare("UPDATE careers SET is_active = 1 WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.delete("/api/careers/:id", (req, res) => {
    db.prepare("DELETE FROM careers WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.put("/api/career/settings", (req, res) => {
    const { club_name, primary_color, secondary_color, logo_url, current_season, language } = req.body;
    const career = db.prepare("SELECT id FROM careers WHERE is_active = 1 LIMIT 1").get() as { id: number };
    if (!career) return res.status(404).json({ error: "No active career" });

    db.prepare(`
      UPDATE careers SET 
        club_name = ?, primary_color = ?, secondary_color = ?, 
        logo_url = ?, current_season = ?, language = ?
      WHERE id = ?
    `).run(club_name, primary_color, secondary_color, logo_url, current_season, language, career.id);
    res.json({ success: true });
  });

  app.put("/api/career/bench-size", (req, res) => {
    const { bench_size } = req.body;
    const career = db.prepare("SELECT id FROM careers WHERE is_active = 1 LIMIT 1").get() as { id: number };
    if (!career) return res.status(404).json({ error: "No active career" });

    db.prepare("UPDATE tactics SET bench_size = ? WHERE career_id = ?").run(bench_size, career.id);
    db.prepare("UPDATE competitions SET bench_size = ? WHERE career_id = ?").run(bench_size, career.id);
    res.json({ success: true });
  });

  app.put("/api/competitions/:id", (req, res) => {
    const { name, cup_stages } = req.body;
    if (name !== undefined && cup_stages !== undefined) {
      db.prepare("UPDATE competitions SET name = ?, cup_stages = ? WHERE id = ?").run(name, cup_stages, req.params.id);
    } else if (name !== undefined) {
      db.prepare("UPDATE competitions SET name = ? WHERE id = ?").run(name, req.params.id);
    } else if (cup_stages !== undefined) {
      db.prepare("UPDATE competitions SET cup_stages = ? WHERE id = ?").run(cup_stages, req.params.id);
    }
    res.json({ success: true });
  });

  app.get("/api/data/export", (req, res) => {
    const tables = [
      'careers', 'players', 'player_stats', 'player_ovr_history', 
      'competitions', 'matches', 'match_events', 'transfers', 
      'monthly_finances', 'academy_players', 'staff', 'history', 
      'clubs', 'objectives', 'tactics', 'tactic_players'
    ];
    const data: any = {};
    tables.forEach(table => {
      data[table] = db.prepare(`SELECT * FROM ${table}`).all();
    });
    res.json(data);
  });

  app.post("/api/data/import", (req, res) => {
    const data = req.body;
    const tables = Object.keys(data);
    
    const transaction = db.transaction(() => {
      tables.forEach(table => {
        db.prepare(`DELETE FROM ${table}`).run();
        const rows = data[table];
        if (rows.length > 0) {
          const columns = Object.keys(rows[0]);
          const placeholders = columns.map(() => '?').join(',');
          const insert = db.prepare(`INSERT INTO ${table} (${columns.join(',')}) VALUES (${placeholders})`);
          rows.forEach((row: any) => {
            const values = columns.map(col => row[col]);
            insert.run(...values);
          });
        }
      });
    });

    try {
      transaction();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get("/api/players", (req, res) => {
    const players = db.prepare("SELECT * FROM players WHERE is_former = 0").all();
    res.json(players);
  });

  app.get("/api/players/former", (req, res) => {
    const players = db.prepare(`
      SELECT 
        p.*,
        (SELECT MAX(season) FROM player_stats WHERE player_id = p.id) as last_season,
        COALESCE(SUM(CASE WHEN ps.competition_type = 'league' THEN ps.matches ELSE 0 END), 0) as league_matches,
        COALESCE(SUM(CASE WHEN ps.competition_type = 'league' THEN ps.goals ELSE 0 END), 0) as league_goals,
        COALESCE(SUM(CASE WHEN ps.competition_type = 'league' THEN ps.assists ELSE 0 END), 0) as league_assists,
        COALESCE(SUM(CASE WHEN ps.competition_type = 'cup' THEN ps.matches ELSE 0 END), 0) as cup_matches,
        COALESCE(SUM(CASE WHEN ps.competition_type = 'cup' THEN ps.goals ELSE 0 END), 0) as cup_goals,
        COALESCE(SUM(CASE WHEN ps.competition_type = 'cup' THEN ps.assists ELSE 0 END), 0) as cup_assists,
        COALESCE(SUM(CASE WHEN ps.competition_type = 'europe' THEN ps.matches ELSE 0 END), 0) as europe_matches,
        COALESCE(SUM(CASE WHEN ps.competition_type = 'europe' THEN ps.goals ELSE 0 END), 0) as europe_goals,
        COALESCE(SUM(CASE WHEN ps.competition_type = 'europe' THEN ps.assists ELSE 0 END), 0) as europe_assists
      FROM players p
      LEFT JOIN player_stats ps ON p.id = ps.player_id
      WHERE p.is_former = 1
      GROUP BY p.id
    `).all();
    res.json(players);
  });

  app.get("/api/database/players", (req, res) => {
    const { name, position, age, nationality, ovr, club } = req.query;
    let query = "SELECT * FROM global_players WHERE 1=1";
    const params: any[] = [];

    if (name) {
      query += " AND name LIKE ?";
      params.push(`%${name}%`);
    }
    if (position) {
      query += " AND positions LIKE ?";
      params.push(`%${position}%`);
    }
    if (age) {
      query += " AND age = ?";
      params.push(age);
    }
    if (nationality) {
      query += " AND nationality LIKE ?";
      params.push(`%${nationality}%`);
    }
    if (ovr) {
      query += " AND ovr >= ?";
      params.push(ovr);
    }
    if (club) {
      query += " AND club_name LIKE ?";
      params.push(`%${club}%`);
    }

    query += " LIMIT 100"; // Limit for efficiency

    const players = db.prepare(query).all(...params);
    res.json(players);
  });

  app.post("/api/database/add-to-squad", (req, res) => {
    const { playerId } = req.body;
    const career = db.prepare("SELECT id FROM careers LIMIT 1").get() as { id: number };
    if (!career) return res.status(400).json({ error: "No active career found" });

    const globalPlayer = db.prepare("SELECT * FROM global_players WHERE id = ?").get(playerId) as any;
    if (!globalPlayer) return res.status(404).json({ error: "Player not found in global database" });

    // Check if player already in squad
    const existing = db.prepare("SELECT id FROM players WHERE career_id = ? AND name = ?").get(career.id, globalPlayer.name);
    if (existing) return res.status(400).json({ error: "Player already in squad" });

    db.prepare(`
      INSERT INTO players (career_id, name, age, nationality, positions, ovr, potential, club_name, value, salary, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      career.id,
      globalPlayer.name,
      globalPlayer.age,
      globalPlayer.nationality,
      globalPlayer.positions,
      globalPlayer.ovr,
      globalPlayer.potential,
      globalPlayer.club_name,
      globalPlayer.value,
      globalPlayer.salary,
      'Rotation'
    );

    res.json({ success: true });
  });

  app.get("/api/tactics", (req, res) => {
    const career = db.prepare("SELECT id FROM careers LIMIT 1").get() as { id: number };
    if (!career) return res.json([]);

    let tactics = db.prepare("SELECT * FROM tactics WHERE career_id = ?").all(career.id);
    
    // Auto-create if missing
    if (tactics.length === 0) {
      const defaultTactics = [
        { name: 'Main', formation: '4-3-3', is_active: 1 },
        { name: 'Offensive', formation: '4-2-3-1', is_active: 0 },
        { name: 'Defensive', formation: '4-4-2', is_active: 0 }
      ];
      defaultTactics.forEach(t => {
        db.prepare("INSERT INTO tactics (career_id, name, formation, is_active) VALUES (?, ?, ?, ?)").run(career.id, t.name, t.formation, t.is_active);
      });
      tactics = db.prepare("SELECT * FROM tactics WHERE career_id = ?").all(career.id);
    }
    
    res.json(tactics);
  });

  app.get("/api/tactics/:id/players", (req, res) => {
    const players = db.prepare(`
      SELECT tp.*, p.name, p.ovr, p.positions 
      FROM tactic_players tp 
      JOIN players p ON tp.player_id = p.id 
      WHERE tp.tactic_id = ?
    `).all(req.params.id);
    res.json(players);
  });

  app.post("/api/tactics/:id/save", (req, res) => {
    const { formation, mentality, build_up_speed, attacking_style, tempo, width, pressing, defensive_line, bench_size, players } = req.body;
    
    const updateTactic = db.prepare(`
      UPDATE tactics SET 
        formation = ?, mentality = ?, build_up_speed = ?, attacking_style = ?, 
        tempo = ?, width = ?, pressing = ?, defensive_line = ?, bench_size = ?
      WHERE id = ?
    `);
    
    const deletePlayers = db.prepare("DELETE FROM tactic_players WHERE tactic_id = ?");
    const insertPlayer = db.prepare(`
      INSERT INTO tactic_players (tactic_id, player_id, position_key, is_starting) 
      VALUES (?, ?, ?, ?)
    `);

    const transaction = db.transaction(() => {
      updateTactic.run(formation, mentality, build_up_speed, attacking_style, tempo, width, pressing, defensive_line, bench_size, req.params.id);
      deletePlayers.run(req.params.id);
      for (const p of players) {
        insertPlayer.run(req.params.id, p.player_id, p.position_key, p.is_starting);
      }
    });

    transaction();
    res.json({ success: true });
  });

  app.post("/api/tactics/:id/activate", (req, res) => {
    const deactivateAll = db.prepare("UPDATE tactics SET is_active = 0");
    const activateOne = db.prepare("UPDATE tactics SET is_active = 1 WHERE id = ?");
    
    const transaction = db.transaction(() => {
      deactivateAll.run();
      activateOne.run(req.params.id);
    });

    transaction();
    res.json({ success: true });
  });

  app.get("/api/competitions", (req, res) => {
    const comps = db.prepare("SELECT * FROM competitions").all();
    res.json(comps);
  });

  app.get("/api/matches", (req, res) => {
    const matches = db.prepare(`
      SELECT m.*, c.type as competition_type 
      FROM matches m 
      JOIN competitions c ON m.competition_id = c.id 
      ORDER BY m.matchday ASC
    `).all();
    res.json(matches);
  });

  app.post("/api/matches/:id/record", (req, res) => {
    const { id } = req.params;
    const { home_score, away_score, events, match_summary } = req.body;

    const match = db.prepare("SELECT * FROM matches WHERE id = ?").get() as any;
    if (!match) return res.status(404).json({ error: "Match not found" });

    const comp = db.prepare("SELECT type FROM competitions WHERE id = ?").get() as any;
    const competitionType = comp?.type || 'league';

    const transaction = db.transaction(() => {
      // 1. Update match
      db.prepare("UPDATE matches SET home_score = ?, away_score = ?, played = 1 WHERE id = ?").run(home_score, away_score, id);

      // 2. Record events and update player stats
      events.forEach((event: any) => {
        // Record event
        db.prepare("INSERT INTO match_events (match_id, player_id, type) VALUES (?, ?, ?)").run(id, event.player_id, event.type);

        // Update player stats
        const existingStats = db.prepare("SELECT * FROM player_stats WHERE player_id = ? AND season = ? AND competition_type = ?")
          .get(event.player_id, match.season, competitionType) as any;

        if (existingStats) {
          if (event.type === 'goal') {
            db.prepare("UPDATE player_stats SET goals = goals + 1 WHERE id = ?").run(existingStats.id);
          } else if (event.type === 'assist') {
            db.prepare("UPDATE player_stats SET assists = assists + 1 WHERE id = ?").run(existingStats.id);
          }
        } else {
          db.prepare("INSERT INTO player_stats (player_id, season, competition_type, goals, assists) VALUES (?, ?, ?, ?, ?)")
            .run(event.player_id, match.season, competitionType, event.type === 'goal' ? 1 : 0, event.type === 'assist' ? 1 : 0);
        }
      });

      // 3. Update matches played for all players in the squad (simplified: assume all squad players played if they were in the squad)
      // Actually, it's better to let the user select who played, but the request didn't specify that.
      // For now, let's just update matches for those who scored or assisted, or we could have a list of participants.
      // The request says "After saving the match, update: Player statistics in Squad ... League Matches".
      // Let's assume the user will provide a list of players who played, or we just update for those in events for now.
      // Wait, the request says "Sections to include: Goalscorers, Assists".
      // Let's add a "participants" field to the request body if we want to be accurate, but I'll stick to the request.
      // I'll add a way to select players who played in the UI.
      const { participants } = req.body;
      if (participants && Array.isArray(participants)) {
        participants.forEach((playerId: number) => {
          const existingStats = db.prepare("SELECT * FROM player_stats WHERE player_id = ? AND season = ? AND competition_type = ?")
            .get(playerId, match.season, competitionType) as any;
          
          if (existingStats) {
            db.prepare("UPDATE player_stats SET matches = matches + 1 WHERE id = ?").run(existingStats.id);
          } else {
            db.prepare("INSERT INTO player_stats (player_id, season, competition_type, matches) VALUES (?, ?, ?, ?)")
              .run(playerId, match.season, competitionType, 1);
          }
        });
      }
    });

    transaction();
    res.json({ success: true });
  });

  app.get("/api/finances", (req, res) => {
    const finances = db.prepare("SELECT * FROM finances ORDER BY date DESC").all();
    res.json(finances);
  });

  app.get("/api/staff", (req, res) => {
    const career = db.prepare("SELECT id FROM careers LIMIT 1").get() as { id: number };
    if (!career) return res.json([]);

    let staff = db.prepare("SELECT * FROM staff WHERE career_id = ?").all(career.id);
    
    if (staff.length === 0) {
      const roles = [
        'Head Coach',
        'Attacking Coach 1', 'Attacking Coach 2', 'Attacking Coach 3',
        'Midfield Coach 1', 'Midfield Coach 2', 'Midfield Coach 3',
        'Defense Coach 1', 'Defense Coach 2', 'Defense Coach 3',
        'Goalkeeper Coach 1', 'Goalkeeper Coach 2', 'Goalkeeper Coach 3'
      ];
      roles.forEach(role => {
        db.prepare("INSERT INTO staff (career_id, role, name) VALUES (?, ?, ?)").run(career.id, role, '');
      });
      staff = db.prepare("SELECT * FROM staff WHERE career_id = ?").all(career.id);
    }
    res.json(staff);
  });

  app.put("/api/staff/:id", (req, res) => {
    const { name } = req.body;
    db.prepare("UPDATE staff SET name = ? WHERE id = ?").run(name, req.params.id);
    res.json({ success: true });
  });

  app.get("/api/academy", (req, res) => {
    const academy = db.prepare("SELECT * FROM academy_players").all();
    res.json(academy);
  });

  app.get("/api/history", (req, res) => {
    const history = db.prepare("SELECT * FROM history ORDER BY season_year DESC").all();
    res.json(history);
  });

  app.post("/api/history", (req, res) => {
    const { season_year, club_name, league_pos, trophies_won, finals_played, notable_transfers } = req.body;
    const career = db.prepare("SELECT id FROM careers LIMIT 1").get() as { id: number };
    if (!career) return res.status(400).json({ error: "No active career found" });

    const result = db.prepare(`
      INSERT INTO history (career_id, season_year, club_name, league_pos, trophies_won, finals_played, notable_transfers)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(career.id, season_year, club_name, league_pos, trophies_won, finals_played, notable_transfers);
    
    res.json({ id: result.lastInsertRowid });
  });

  app.put("/api/history/:id", (req, res) => {
    const { season_year, club_name, league_pos, trophies_won, finals_played, notable_transfers } = req.body;
    db.prepare(`
      UPDATE history SET 
        season_year = ?, club_name = ?, league_pos = ?, 
        trophies_won = ?, finals_played = ?, notable_transfers = ?
      WHERE id = ?
    `).run(season_year, club_name, league_pos, trophies_won, finals_played, notable_transfers, req.params.id);
    
    res.json({ success: true });
  });

  app.delete("/api/history/:id", (req, res) => {
    db.prepare("DELETE FROM history WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/clubs", (req, res) => {
    const clubs = db.prepare("SELECT * FROM clubs").all();
    res.json(clubs);
  });

  app.get("/api/objectives", (req, res) => {
    const objectives = db.prepare("SELECT * FROM objectives").all();
    res.json(objectives);
  });

  app.post("/api/objectives", (req, res) => {
    const { title, competition, target, status } = req.body;
    const career = db.prepare("SELECT id FROM careers LIMIT 1").get() as { id: number };
    if (!career) return res.status(400).json({ error: "No active career found" });

    const result = db.prepare(`
      INSERT INTO objectives (career_id, title, competition, target, status)
      VALUES (?, ?, ?, ?, ?)
    `).run(career.id, title, competition, target, status || 'Not Started');
    
    res.json({ id: result.lastInsertRowid });
  });

  app.put("/api/objectives/:id", (req, res) => {
    const { title, competition, target, status } = req.body;
    db.prepare(`
      UPDATE objectives SET 
        title = ?, competition = ?, target = ?, status = ?
      WHERE id = ?
    `).run(title, competition, target, status, req.params.id);
    
    res.json({ success: true });
  });

  app.delete("/api/objectives/:id", (req, res) => {
    db.prepare("DELETE FROM objectives WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/transfers", (req, res) => {
    const transfers = db.prepare("SELECT * FROM transfers ORDER BY date DESC").all();
    res.json(transfers);
  });

  app.post("/api/transfers", (req, res) => {
    const { player_name, type, from_club, to_club, fee, season, date } = req.body;
    const career = db.prepare("SELECT id FROM careers LIMIT 1").get() as { id: number };
    
    if (!career) return res.status(400).json({ error: "No active career found" });

    const result = db.prepare(`
      INSERT INTO transfers (career_id, player_name, type, from_club, to_club, fee, season, date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(career.id, player_name, type, from_club, to_club, fee, season, date);
    
    res.json({ id: result.lastInsertRowid });
  });

  app.put("/api/transfers/:id", (req, res) => {
    const { player_name, type, from_club, to_club, fee, season, date } = req.body;
    db.prepare(`
      UPDATE transfers SET 
        player_name = ?, type = ?, from_club = ?, to_club = ?, 
        fee = ?, season = ?, date = ?
      WHERE id = ?
    `).run(player_name, type, from_club, to_club, fee, season, date, req.params.id);
    
    res.json({ success: true });
  });

  app.delete("/api/transfers/:id", (req, res) => {
    db.prepare("DELETE FROM transfers WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/finances/monthly", (req, res) => {
    const career = db.prepare("SELECT id FROM careers LIMIT 1").get() as { id: number };
    if (!career) return res.json([]);

    let monthly = db.prepare("SELECT * FROM monthly_finances WHERE career_id = ?").all(career.id);
    
    // Auto-create months if missing
    if (monthly.length === 0) {
      const months = [
        'July', 'August', 'September', 'October', 'November', 'December',
        'January', 'February', 'March', 'April', 'May', 'June'
      ];
      months.forEach(m => {
        db.prepare("INSERT INTO monthly_finances (career_id, month) VALUES (?, ?)").run(career.id, m);
      });
      monthly = db.prepare("SELECT * FROM monthly_finances WHERE career_id = ?").all(career.id);
    }
    
    res.json(monthly);
  });

  app.put("/api/finances/monthly/:id", (req, res) => {
    const { transfer_spending, transfer_income, bonuses, competition_revenue, sponsorship, budget_after_month } = req.body;
    db.prepare(`
      UPDATE monthly_finances SET 
        transfer_spending = ?, transfer_income = ?, bonuses = ?, 
        competition_revenue = ?, sponsorship = ?, budget_after_month = ?
      WHERE id = ?
    `).run(transfer_spending, transfer_income, bonuses, competition_revenue, sponsorship, budget_after_month, req.params.id);
    
    res.json({ success: true });
  });

  app.put("/api/career/budget", (req, res) => {
    const { current_budget } = req.body;
    const career = db.prepare("SELECT id FROM careers LIMIT 1").get() as { id: number };
    if (!career) return res.status(404).json({ error: "No career found" });

    db.prepare("UPDATE careers SET current_budget = ? WHERE id = ?").run(current_budget, career.id);
    res.json({ success: true });
  });

  app.get("/api/academy", (req, res) => {
    const academy = db.prepare("SELECT * FROM academy_players").all();
    res.json(academy);
  });

  app.post("/api/academy", (req, res) => {
    const { name, age, position, ovr, potential, status } = req.body;
    const career = db.prepare("SELECT id FROM careers LIMIT 1").get() as { id: number };
    if (!career) return res.status(400).json({ error: "No active career found" });

    const result = db.prepare(`
      INSERT INTO academy_players (career_id, name, age, position, ovr, potential, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(career.id, name, age, position, ovr, potential, status);
    
    res.json({ id: result.lastInsertRowid });
  });

  app.put("/api/academy/:id", (req, res) => {
    const { name, age, position, ovr, potential, status } = req.body;
    db.prepare(`
      UPDATE academy_players SET 
        name = ?, age = ?, position = ?, 
        ovr = ?, potential = ?, status = ?
      WHERE id = ?
    `).run(name, age, position, ovr, potential, status, req.params.id);
    
    res.json({ success: true });
  });

  app.delete("/api/academy/:id", (req, res) => {
    db.prepare("DELETE FROM academy_players WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.post("/api/academy/promote/:id", (req, res) => {
    const player = db.prepare("SELECT * FROM academy_players WHERE id = ?").get(req.params.id) as any;
    if (!player) return res.status(404).json({ error: "Player not found" });

    const career = db.prepare("SELECT club_name FROM careers WHERE id = ?").get(player.career_id) as { club_name: string };

    // Move to players table
    db.prepare(`
      INSERT INTO players (career_id, name, age, positions, ovr, potential, club_name, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(player.career_id, player.name, player.age, player.position, player.ovr, player.potential, career.club_name, 'Rotation');

    // Remove from academy
    db.prepare("DELETE FROM academy_players WHERE id = ?").run(req.params.id);

    res.json({ success: true });
  });

  app.get("/api/evolution", (req, res) => {
    const players = db.prepare("SELECT * FROM players").all() as any[];
    const evolution = players.map(player => {
      const history = db.prepare("SELECT * FROM player_ovr_history WHERE player_id = ? ORDER BY season ASC").all(player.id);
      return { ...player, history };
    });
    res.json(evolution);
  });

  app.post("/api/evolution/:playerId", (req, res) => {
    const { season, ovr } = req.body;
    db.prepare("INSERT INTO player_ovr_history (player_id, season, ovr) VALUES (?, ?, ?)").run(req.params.playerId, season, ovr);
    res.json({ success: true });
  });

  app.delete("/api/evolution/history/:id", (req, res) => {
    db.prepare("DELETE FROM player_ovr_history WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.post("/api/match/simulate", (req, res) => {
    const clubs = db.prepare("SELECT id FROM clubs").all() as { id: number }[];
    
    // Simple simulation: everyone plays one match
    // In a real app, we'd have a schedule, but for this demo we'll just randomize
    clubs.forEach(club => {
      const goalsFor = Math.floor(Math.random() * 4);
      const goalsAgainst = Math.floor(Math.random() * 4);
      let points = 0;
      let wins = 0, draws = 0, losses = 0;

      if (goalsFor > goalsAgainst) {
        points = 3; wins = 1;
      } else if (goalsFor === goalsAgainst) {
        points = 1; draws = 1;
      } else {
        losses = 1;
      }

      db.prepare(`
        UPDATE standings 
        SET played = played + 1, 
            wins = wins + ?, 
            draws = draws + ?, 
            losses = losses + ?, 
            goals_for = goals_for + ?, 
            goals_against = goals_against + ?, 
            points = points + ?
        WHERE club_id = ?
      `).run(wins, draws, losses, goalsFor, goalsAgainst, points, club.id);
    });

    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(process.cwd(), "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(process.cwd(), "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
