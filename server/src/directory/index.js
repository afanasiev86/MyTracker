import 'dotenv/config';
import mongoose from 'mongoose';
import { assertStartupConfig, getConfig } from '../config.js';
import Project from '../models/Project.js';
import { createDirectoryApp } from './app.js';

const config = getConfig();
assertStartupConfig(config);
await mongoose.connect(config.mongoUrl);
await Project.init();
createDirectoryApp().listen(config.directory.port, '127.0.0.1');
