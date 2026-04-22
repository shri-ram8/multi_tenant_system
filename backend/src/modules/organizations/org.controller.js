const orgService = require('./org.service')

const getMyOrg = async (req, res) => {
  try {
    const org = await orgService.getOrgById(req.user.organization_id)
    res.status(200).json({ org })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
}

const inviteMember = async (req, res) => {
  try {
    const { name, email, password } = req.body
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password required' })
    }

    const member = await orgService.addMember(
      { name, email, password },
      req.user.organization_id
    )
    res.status(201).json({ member })
  } catch (err) {
    res.status(400).json({ message: err.message })
  }
}

const getMembers = async (req, res) => {
  try {
    const members = await orgService.getMembersByOrg(req.user.organization_id)
    res.status(200).json({ members })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
}

module.exports = { getMyOrg, inviteMember, getMembers }
