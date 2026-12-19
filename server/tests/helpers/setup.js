// Test files run in parallel. Each worker gets its own upload folder, so one file's clean-up
// cannot delete pictures another file is still using.
process.env.UPLOAD_DIR = `${process.env.UPLOAD_DIR}-${process.env.VITEST_POOL_ID ?? process.pid}`;
