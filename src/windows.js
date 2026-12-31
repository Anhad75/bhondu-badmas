// Where are the open windows? Each system answers in its own way, both return the same thing.
module.exports = process.platform === 'darwin' ? require('./windows-mac') : require('./windows-win');
