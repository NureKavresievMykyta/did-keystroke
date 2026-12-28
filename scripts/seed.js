require('./core').seed().catch(e=>{console.error(e.message);process.exitCode=1})
