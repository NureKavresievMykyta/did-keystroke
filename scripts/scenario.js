require('./core').scenario().catch(e=>{console.error(e.message);process.exitCode=1})
