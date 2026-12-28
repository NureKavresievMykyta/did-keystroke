require('./core').deploy().catch(e=>{console.error(e.message);process.exitCode=1})
