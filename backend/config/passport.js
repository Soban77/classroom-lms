import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import pool from '../config/database.js';
import dotenv from 'dotenv';

dotenv.config();

passport.use(
    new GoogleStrategy(
        {
            clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: '/auth/google/callback',
        },
        async (accessToken, refreshToken, profile, done) => {
            try {
                const result = await pool.query(
                    'SELECT * FROM users WHERE google_id = $1',
                    [profile.id]
                );

                if (result.rows.length > 0) {
                    return done(null, result.rows[0]);
                }

                // Create new user
                const newUser = await pool.query(
                    `INSERT INTO users (google_id, email, first_name, last_name, profile_picture, role) 
                     VALUES ($1, $2, $3, $4, $5, $6) 
                     RETURNING *`,
                    [
                        profile.id,
                        profile.emails[0].value,
                        profile.name.givenName,
                        profile.name.familyName,
                        profile.photos[0]?.value,
                        'student',
                    ]
                );

                return done(null, newUser.rows[0]);
            } catch (error) {
                return done(error);
            }
        }
    )
);

passport.serializeUser((user, done) => {
    done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
        done(null, result.rows[0]);
    } catch (error) {
        done(error);
    }
});

export default passport;
